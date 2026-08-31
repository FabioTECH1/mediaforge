<?php

use App\Jobs\ProcessPdfsJob;
use App\Utils\PdfProcessor;
use App\Utils\ToolJobCancellation;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;

test('does not process a PDF after cancellation is requested', function () {
    Storage::fake('local');
    $jobId = '01KPDFCANCELLED00000000000';
    $inputPath = "tool-uploads/{$jobId}/0.pdf";
    Storage::disk('local')->put($inputPath, 'pdf');
    ToolJobCancellation::request($jobId);
    $processor = Mockery::mock(PdfProcessor::class);
    $processor->shouldNotReceive('merge', 'split');

    (new ProcessPdfsJob(
        $jobId,
        [['path' => $inputPath, 'name' => 'document.pdf']],
        ['mergeSplit' => ['mode' => 'merge', 'splitMethod' => null, 'pageRanges' => null]],
    ))->handle($processor);

    Storage::disk('local')->assertMissing($inputPath);
    Storage::disk('local')->assertMissing("downloads/merged_document_{$jobId}.pdf");
});

test('merges PDFs in order and removes the private sources', function () {
    Storage::fake('local');
    $jobId = '01KPDFMERGE000000000000000';
    $firstPath = "tool-uploads/{$jobId}/0.pdf";
    $secondPath = "tool-uploads/{$jobId}/1.pdf";
    $outputPath = "downloads/merged_document_{$jobId}.pdf";
    Storage::disk('local')->put($firstPath, pdfFixture(['First PDF']));
    Storage::disk('local')->put($secondPath, pdfFixture(['Second PDF']));

    (new ProcessPdfsJob(
        $jobId,
        [
            ['path' => $firstPath, 'name' => 'first.pdf'],
            ['path' => $secondPath, 'name' => 'second.pdf'],
        ],
        ['mergeSplit' => ['mode' => 'merge', 'splitMethod' => null, 'pageRanges' => null]],
    ))->handle(app(PdfProcessor::class));

    Storage::disk('local')->assertMissing($firstPath);
    Storage::disk('local')->assertMissing($secondPath);
    Storage::disk('local')->assertExists($outputPath);
    expect(pdfPageCount(Storage::disk('local')->path($outputPath)))->toBe(2);
    $mergedText = Process::run(['pdftotext', Storage::disk('local')->path($outputPath), '-'])->output();
    expect(strpos($mergedText, 'First PDF'))->toBeLessThan(strpos($mergedText, 'Second PDF'));
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('completed')
        ->progress->toBe(100)
        ->filename->toBe("merged_document_{$jobId}.pdf")
        ->displayFilename->toBe('merged_document.pdf')
        ->previewType->toBe('pdf')
        ->expiresAt->toBeString();
});

test('splits selected page ranges into a ZIP archive', function () {
    Storage::fake('local');
    $jobId = '01KPDFSPLITRANGES000000000';
    $inputPath = "tool-uploads/{$jobId}/0.pdf";
    $outputPath = "downloads/report_split_{$jobId}.zip";
    Storage::disk('local')->put($inputPath, pdfFixture(['One', 'Two', 'Three', 'Four', 'Five']));

    (new ProcessPdfsJob(
        $jobId,
        [['path' => $inputPath, 'name' => 'report.pdf']],
        ['mergeSplit' => ['mode' => 'split', 'splitMethod' => 'range', 'pageRanges' => '1-2, 4, 5']],
    ))->handle(app(PdfProcessor::class));

    $archive = new ZipArchive;
    expect($archive->open(Storage::disk('local')->path($outputPath)))->toBeTrue();
    expect($archive->numFiles)->toBe(3);
    expect($archive->getNameIndex(0))->toBe('pages_1-2.pdf');
    expect($archive->getNameIndex(1))->toBe('page_4.pdf');
    expect($archive->getNameIndex(2))->toBe('page_5.pdf');
    $archive->close();
    Storage::disk('local')->assertMissing($inputPath);
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('completed')
        ->displayFilename->toBe('report_split.zip')
        ->previewType->toBe('archive');
});

test('splits a PDF into fixed page groups', function () {
    Storage::fake('local');
    $jobId = '01KPDFSPLITEVERYX000000000';
    $inputPath = "tool-uploads/{$jobId}/0.pdf";
    $outputPath = "downloads/handbook_split_{$jobId}.zip";
    Storage::disk('local')->put($inputPath, pdfFixture(['One', 'Two', 'Three', 'Four', 'Five']));

    (new ProcessPdfsJob(
        $jobId,
        [['path' => $inputPath, 'name' => 'handbook.pdf']],
        ['mergeSplit' => ['mode' => 'split', 'splitMethod' => 'every-x', 'pageRanges' => '2']],
    ))->handle(app(PdfProcessor::class));

    $archive = new ZipArchive;
    expect($archive->open(Storage::disk('local')->path($outputPath)))->toBeTrue();
    expect($archive->numFiles)->toBe(3);
    expect($archive->getNameIndex(0))->toBe('pages_1-2.pdf');
    expect($archive->getNameIndex(1))->toBe('pages_3-4.pdf');
    expect($archive->getNameIndex(2))->toBe('page_5.pdf');
    $archive->close();
    expect(Cache::get("tool_job_{$jobId}"))
        ->displayFilename->toBe('handbook_split.zip');
});

test('extracts every PDF page into a ZIP archive', function () {
    Storage::fake('local');
    $jobId = '01KPDFSPLITALL000000000000';
    $inputPath = "tool-uploads/{$jobId}/0.pdf";
    $outputPath = "downloads/slides_split_{$jobId}.zip";
    Storage::disk('local')->put($inputPath, pdfFixture(['One', 'Two', 'Three']));

    (new ProcessPdfsJob(
        $jobId,
        [['path' => $inputPath, 'name' => 'slides.pdf']],
        ['mergeSplit' => ['mode' => 'split', 'splitMethod' => 'extract-all', 'pageRanges' => null]],
    ))->handle(app(PdfProcessor::class));

    $archive = new ZipArchive;
    expect($archive->open(Storage::disk('local')->path($outputPath)))->toBeTrue();
    expect($archive->numFiles)->toBe(3);
    expect($archive->getNameIndex(0))->toBe('page_1.pdf');
    expect($archive->getNameIndex(2))->toBe('page_3.pdf');
    $archive->close();
    expect(Cache::get("tool_job_{$jobId}"))
        ->displayFilename->toBe('slides_split.zip');
});

test('returns a stable error and cleans files for an invalid page range', function () {
    Storage::fake('local');
    $jobId = '01KPDFSPLITINVALID00000000';
    $inputPath = "tool-uploads/{$jobId}/0.pdf";
    Storage::disk('local')->put($inputPath, pdfFixture(['One', 'Two']));

    (new ProcessPdfsJob(
        $jobId,
        [['path' => $inputPath, 'name' => 'short.pdf']],
        ['mergeSplit' => ['mode' => 'split', 'splitMethod' => 'range', 'pageRanges' => '1-4']],
    ))->handle(app(PdfProcessor::class));

    Storage::disk('local')->assertMissing($inputPath);
    expect(Storage::disk('local')->allFiles('downloads'))->toBeEmpty();
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('failed')
        ->error->toBe('pdf_processing_failed')
        ->message->toBe('The PDF could not be processed. Check that it is valid and not password protected.');
});

function pdfFixture(array $pageTexts): string
{
    $fontObject = 3 + (count($pageTexts) * 2);
    $pageReferences = [];
    $objects = [
        1 => '<< /Type /Catalog /Pages 2 0 R >>',
    ];

    foreach ($pageTexts as $index => $text) {
        $pageObject = 3 + ($index * 2);
        $contentObject = $pageObject + 1;
        $pageReferences[] = "{$pageObject} 0 R";
        $stream = 'BT /F1 12 Tf 72 720 Td ('.str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $text).') Tj ET';
        $objects[$pageObject] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 {$fontObject} 0 R >> >> /Contents {$contentObject} 0 R >>";
        $objects[$contentObject] = '<< /Length '.strlen($stream)." >>\nstream\n{$stream}\nendstream";
    }

    $objects[2] = '<< /Type /Pages /Kids ['.implode(' ', $pageReferences).'] /Count '.count($pageTexts).' >>';
    $objects[$fontObject] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
    ksort($objects);
    $pdf = "%PDF-1.4\n";
    $offsets = [0];

    foreach ($objects as $objectNumber => $object) {
        $offsets[$objectNumber] = strlen($pdf);
        $pdf .= "{$objectNumber} 0 obj\n{$object}\nendobj\n";
    }

    $xrefOffset = strlen($pdf);
    $objectCount = count($objects) + 1;
    $pdf .= "xref\n0 {$objectCount}\n0000000000 65535 f \n";

    for ($objectNumber = 1; $objectNumber < $objectCount; $objectNumber++) {
        $pdf .= sprintf('%010d 00000 n ', $offsets[$objectNumber])."\n";
    }

    return $pdf."trailer\n<< /Size {$objectCount} /Root 1 0 R >>\nstartxref\n{$xrefOffset}\n%%EOF\n";
}

function pdfPageCount(string $path): int
{
    $result = Process::run(['pdfinfo', $path]);
    preg_match('/^Pages:\s+(\d+)$/m', $result->output(), $matches);

    return (int) ($matches[1] ?? 0);
}
