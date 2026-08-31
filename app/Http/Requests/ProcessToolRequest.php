<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;
use Illuminate\Validation\Validator;

class ProcessToolRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $toolId = $this->route('toolId');
        abort_unless(in_array($toolId, ['vid-mp3', 'img-convert', 'img-compress', 'pdf-merge'], true), 404);

        return match ($toolId) {
            'vid-mp3' => $this->videoRules(),
            'img-convert' => $this->converterRules(),
            'img-compress' => $this->compressorRules(),
            'pdf-merge' => $this->pdfRules(),
        };
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
        if ($this->route('toolId') === 'pdf-merge') {
            return [
                'files.required' => 'Please upload at least one PDF.',
                'files.array' => 'Please upload at least one PDF.',
                'files.min' => 'Upload at least two PDFs to merge.',
                'files.max' => 'Upload no more than ten PDFs at a time.',
                'files.size' => 'Upload exactly one PDF to split.',
                'files.total_size' => 'The combined PDF upload must not exceed 100 MB.',
                'files.*.file' => 'Upload a valid PDF document.',
                'files.*.mimes' => 'Upload a valid PDF document.',
                'files.*.max' => 'Each PDF must not exceed 100 MB.',
                'options.array' => 'The PDF processing options are invalid.',
                'options.mergeSplit.mode.required' => 'Choose whether to merge or split PDFs.',
                'options.mergeSplit.mode.in' => 'Choose either merge or split.',
                'options.mergeSplit.splitMethod.required' => 'Choose how the PDF should be split.',
                'options.mergeSplit.splitMethod.in' => 'Choose split by range, every X pages, or extract all pages.',
                'options.mergeSplit.pageRanges.required' => 'Enter the page range or number of pages per split.',
                'options.mergeSplit.pageRanges.regex' => 'Enter page ranges like 1-5, 8, 10-12.',
                'options.mergeSplit.pageRanges.integer' => 'Pages per split must be a whole number.',
                'options.mergeSplit.pageRanges.between' => 'Pages per split must be between 1 and 1,000.',
            ];
        }

        if ($this->route('toolId') !== 'vid-mp3') {
            $supportedImageMessage = $this->route('toolId') === 'img-compress'
                ? 'Upload a supported JPG, PNG, or WebP image.'
                : 'Upload a supported JPG, PNG, WebP, BMP, GIF, or AVIF image.';

            return [
                'files.required' => 'Please upload at least one image.',
                'files.array' => 'Please upload at least one image.',
                'files.min' => 'Please upload at least one image.',
                'files.max' => 'Upload no more than five images at a time.',
                'files.*.file' => $supportedImageMessage,
                'files.*.mimes' => $supportedImageMessage,
                'files.*.max' => 'Each image must not exceed 25 MB.',
                'files.*.dimensions' => 'Each image must be no larger than 10,000 × 10,000 pixels.',
                'options.array' => 'The processing options are invalid.',
                'options.converter.format.required' => 'Choose an output image format.',
                'options.converter.format.in' => 'Choose WebP, PNG, JPG, AVIF, or ICO as the output format.',
                'options.converter.icoSizes.required' => 'Choose at least one icon size.',
                'options.converter.icoSizes.min' => 'Choose at least one icon size.',
                'options.converter.icoSizes.*.in' => 'Choose icon sizes from 16, 24, 32, 48, or 64 pixels.',
                'options.compressor.compressionLevel.required' => 'Choose a compression level.',
                'options.compressor.compressionLevel.between' => 'Compression must be between 1% and 100%.',
                'options.compressor.targetSizeMB.numeric' => 'The target size must be a number in megabytes.',
            ];
        }

        return [
            'files.required' => 'Please upload one video file.',
            'files.array' => 'Please upload one video file.',
            'files.size' => 'Please upload only one video at a time.',
            'files.0.required' => 'Please upload one video file.',
            'files.0.uploaded' => 'The server could not accept this upload. The video may exceed its current upload limit.',
            'files.0.file' => 'Upload a supported MP4, MOV, AVI, MKV, WebM, MPEG, or MPG video.',
            'files.0.mimes' => 'Upload a supported MP4, MOV, AVI, MKV, WebM, MPEG, or MPG video.',
            'files.0.max' => 'The video must not exceed 100 MB.',
            'options.array' => 'The processing options are invalid.',
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($this->route('toolId') === 'pdf-merge') {
                    $totalSize = 0;

                    foreach ((array) $this->file('files', []) as $index => $file) {
                        $totalSize += $file->getSize() ?: 0;

                        if ($validator->errors()->has("files.{$index}")) {
                            continue;
                        }

                        $signature = file_get_contents($file->getPathname(), false, null, 0, 5);

                        if ($signature !== '%PDF-') {
                            $validator->errors()->add("files.{$index}", 'Upload a valid PDF document.');
                        }
                    }

                    if ($totalSize > 100 * 1024 * 1024) {
                        $validator->errors()->add('files', 'The combined PDF upload must not exceed 100 MB.');
                    }

                    return;
                }

                if (! in_array($this->route('toolId'), ['img-convert', 'img-compress'], true)
                    || $validator->errors()->has('files')) {
                    return;
                }

                foreach ((array) $this->file('files', []) as $index => $file) {
                    if ($validator->errors()->has("files.{$index}")) {
                        continue;
                    }

                    $dimensions = @getimagesize($file->getPathname());

                    if (is_array($dimensions) && ($dimensions[0] * $dimensions[1]) > 40_000_000) {
                        $validator->errors()->add(
                            "files.{$index}",
                            'Each image must contain no more than 40 megapixels.',
                        );
                    }
                }
            },
        ];
    }

    protected function prepareForValidation(): void
    {
        $options = $this->input('options');

        if (! is_string($options)) {
            return;
        }

        $decoded = json_decode($options, true);

        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            $this->merge(['options' => $decoded]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    private function videoRules(): array
    {
        return [
            'files' => ['required', 'array', 'size:1'],
            'files.0' => [
                'required',
                File::types(['mp4', 'mov', 'avi', 'mkv', 'webm', 'mpeg', 'mpg'])->max('100mb'),
            ],
            'options' => ['nullable', 'array'],
        ];
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    private function converterRules(): array
    {
        return array_merge($this->imageRules(['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif', 'avif']), [
            'options' => ['required', 'array:converter'],
            'options.converter' => ['required', 'array:format,maintainTransparency,icoSizes'],
            'options.converter.format' => ['required', 'string', Rule::in(['webp', 'png', 'jpg', 'avif', 'ico'])],
            'options.converter.maintainTransparency' => ['required', 'boolean'],
            'options.converter.icoSizes' => [
                Rule::requiredIf(fn (): bool => $this->input('options.converter.format') === 'ico'),
                'array',
                'min:1',
                'max:5',
            ],
            'options.converter.icoSizes.*' => ['integer', Rule::in([16, 24, 32, 48, 64])],
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    private function compressorRules(): array
    {
        return array_merge($this->imageRules(['jpg', 'jpeg', 'png', 'webp']), [
            'options' => ['required', 'array:compressor'],
            'options.compressor' => ['required', 'array:compressionLevel,targetSizeMB'],
            'options.compressor.compressionLevel' => ['required', 'integer', 'between:1,100'],
            'options.compressor.targetSizeMB' => ['nullable', 'numeric', 'min:0.05', 'max:25'],
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    private function pdfRules(): array
    {
        $mode = $this->input('options.mergeSplit.mode');
        $splitMethod = $this->input('options.mergeSplit.splitMethod');

        return [
            'files' => [
                'required',
                'array',
                Rule::when($mode === 'merge', ['min:2', 'max:10'], ['size:1']),
            ],
            'files.*' => [
                'required',
                File::types(['pdf'])->max('100mb'),
            ],
            'options' => ['required', 'array:mergeSplit'],
            'options.mergeSplit' => ['required', 'array:mode,splitMethod,pageRanges'],
            'options.mergeSplit.mode' => ['required', 'string', Rule::in(['merge', 'split'])],
            'options.mergeSplit.splitMethod' => [
                Rule::requiredIf($mode === 'split'),
                'nullable',
                'string',
                Rule::in(['range', 'every-x', 'extract-all']),
            ],
            'options.mergeSplit.pageRanges' => [
                Rule::requiredIf($mode === 'split' && in_array($splitMethod, ['range', 'every-x'], true)),
                'nullable',
                Rule::when($splitMethod === 'range', [
                    'string',
                    'max:200',
                    'regex:/^\s*\d+(?:\s*-\s*\d+)?(?:\s*,\s*\d+(?:\s*-\s*\d+)?)*\s*$/',
                ]),
                Rule::when($splitMethod === 'every-x', ['integer', 'between:1,1000']),
            ],
        ];
    }

    /**
     * @param  array<int, string>  $types
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    private function imageRules(array $types): array
    {
        return [
            'files' => ['required', 'array', 'min:1', 'max:5'],
            'files.*' => [
                'required',
                File::image(allowSvg: false)
                    ->types($types)
                    ->max('25mb')
                    ->dimensions(Rule::dimensions()->maxWidth(10_000)->maxHeight(10_000)),
            ],
            'options' => ['required', 'array'],
        ];
    }
}
