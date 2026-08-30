<?php

namespace App\Utils;

use Illuminate\Support\Facades\Process;
use RuntimeException;

class PdfProcessor
{
    /**
     * @param  array<int, string>  $inputPaths
     */
    public function merge(array $inputPaths, string $outputPath): void
    {
        if (count($inputPaths) < 2) {
            throw new RuntimeException('At least two PDFs are required for merging.');
        }

        $this->run(array_merge(['pdfunite'], $inputPaths, [$outputPath]));
        $this->ensureOutput($outputPath);
    }

    /**
     * @return array<int, array{name: string, path: string}>
     */
    public function split(
        string $inputPath,
        string $workDirectory,
        string $method,
        ?string $pageRanges,
    ): array {
        $this->makeDirectory($workDirectory);
        $pageCount = $this->pageCount($inputPath);

        return match ($method) {
            'range' => $this->splitRanges($inputPath, $workDirectory, $pageRanges, $pageCount),
            'every-x' => $this->splitEvery($inputPath, $workDirectory, $pageRanges, $pageCount),
            'extract-all' => $this->extractAll($inputPath, $workDirectory, $pageCount),
            default => throw new RuntimeException('The split method is not supported.'),
        };
    }

    private function pageCount(string $inputPath): int
    {
        $result = Process::timeout(30)->run(['pdfinfo', $inputPath]);

        if ($result->failed() || ! preg_match('/^Pages:\s+(\d+)$/m', $result->output(), $matches)) {
            throw new RuntimeException('The PDF page count could not be read.');
        }

        $pageCount = (int) $matches[1];

        if ($pageCount < 1) {
            throw new RuntimeException('The PDF does not contain any pages.');
        }

        return $pageCount;
    }

    /**
     * @return array<int, array{name: string, path: string}>
     */
    private function splitRanges(
        string $inputPath,
        string $workDirectory,
        ?string $pageRanges,
        int $pageCount,
    ): array {
        if (! is_string($pageRanges) || trim($pageRanges) === '') {
            throw new RuntimeException('Page ranges are required.');
        }

        $entries = [];

        foreach (explode(',', $pageRanges) as $rangeIndex => $range) {
            $range = trim($range);

            if (! preg_match('/^(\d+)(?:\s*-\s*(\d+))?$/', $range, $matches)) {
                throw new RuntimeException('A page range is invalid.');
            }

            $start = (int) $matches[1];
            $end = isset($matches[2]) ? (int) $matches[2] : $start;

            if ($start < 1 || $end < $start || $end > $pageCount) {
                throw new RuntimeException('A page range is outside the document.');
            }

            $entries[] = $this->extractGroup(
                $inputPath,
                $workDirectory,
                $start,
                $end,
                $rangeIndex + 1,
            );
        }

        return $entries;
    }

    /**
     * @return array<int, array{name: string, path: string}>
     */
    private function splitEvery(
        string $inputPath,
        string $workDirectory,
        ?string $pageRanges,
        int $pageCount,
    ): array {
        $pagesPerSplit = filter_var($pageRanges, FILTER_VALIDATE_INT);

        if (! is_int($pagesPerSplit) || $pagesPerSplit < 1) {
            throw new RuntimeException('Pages per split must be a positive whole number.');
        }

        $entries = [];
        $groupIndex = 1;
        $template = "{$workDirectory}/source-page-%d.pdf";
        $this->run(['pdfseparate', $inputPath, $template]);

        for ($start = 1; $start <= $pageCount; $start += $pagesPerSplit) {
            $end = min($pageCount, $start + $pagesPerSplit - 1);
            $pagePaths = [];

            for ($page = $start; $page <= $end; $page++) {
                $path = "{$workDirectory}/source-page-{$page}.pdf";
                $this->ensureOutput($path);
                $pagePaths[] = $path;
            }

            $entries[] = $this->finalizeGroup(
                $pagePaths,
                $workDirectory,
                $start,
                $end,
                $groupIndex,
            );
            $groupIndex++;
        }

        return $entries;
    }

    /**
     * @return array<int, array{name: string, path: string}>
     */
    private function extractAll(string $inputPath, string $workDirectory, int $pageCount): array
    {
        $template = "{$workDirectory}/page-%d.pdf";
        $this->run(['pdfseparate', $inputPath, $template]);
        $entries = [];

        for ($page = 1; $page <= $pageCount; $page++) {
            $path = "{$workDirectory}/page-{$page}.pdf";
            $this->ensureOutput($path);
            $entries[] = ['name' => "page_{$page}.pdf", 'path' => $path];
        }

        return $entries;
    }

    /**
     * @return array{name: string, path: string}
     */
    private function extractGroup(
        string $inputPath,
        string $workDirectory,
        int $start,
        int $end,
        int $groupIndex,
    ): array {
        $template = "{$workDirectory}/group-{$groupIndex}-page-%d.pdf";
        $this->run([
            'pdfseparate',
            '-f', (string) $start,
            '-l', (string) $end,
            $inputPath,
            $template,
        ]);
        $pagePaths = [];

        for ($page = $start; $page <= $end; $page++) {
            $path = "{$workDirectory}/group-{$groupIndex}-page-{$page}.pdf";
            $this->ensureOutput($path);
            $pagePaths[] = $path;
        }

        return $this->finalizeGroup($pagePaths, $workDirectory, $start, $end, $groupIndex);
    }

    /**
     * @param  array<int, string>  $pagePaths
     * @return array{name: string, path: string}
     */
    private function finalizeGroup(
        array $pagePaths,
        string $workDirectory,
        int $start,
        int $end,
        int $groupIndex,
    ): array {
        $name = $start === $end ? "page_{$start}.pdf" : "pages_{$start}-{$end}.pdf";
        $outputPath = "{$workDirectory}/{$name}";

        if (is_file($outputPath)) {
            $name = pathinfo($name, PATHINFO_FILENAME)."_{$groupIndex}.pdf";
            $outputPath = "{$workDirectory}/{$name}";
        }

        if (count($pagePaths) === 1) {
            if (! rename($pagePaths[0], $outputPath)) {
                throw new RuntimeException('A split PDF page could not be finalized.');
            }
        } else {
            $this->merge($pagePaths, $outputPath);

            foreach ($pagePaths as $pagePath) {
                if (is_file($pagePath)) {
                    unlink($pagePath);
                }
            }
        }

        return ['name' => $name, 'path' => $outputPath];
    }

    /**
     * @param  array<int, string>  $command
     */
    private function run(array $command): void
    {
        $result = Process::timeout(120)->run($command);

        if ($result->failed()) {
            throw new RuntimeException('The PDF command failed.');
        }
    }

    private function makeDirectory(string $path): void
    {
        if (! is_dir($path) && ! mkdir($path, 0755, true) && ! is_dir($path)) {
            throw new RuntimeException('The PDF work directory could not be created.');
        }
    }

    private function ensureOutput(string $path): void
    {
        if (! is_file($path) || filesize($path) === 0) {
            throw new RuntimeException('The PDF processor did not produce an output file.');
        }
    }
}
