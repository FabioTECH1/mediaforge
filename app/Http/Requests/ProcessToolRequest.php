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
        abort_unless(in_array($toolId, ['vid-mp3', 'img-convert', 'img-compress'], true), 404);

        return match ($toolId) {
            'vid-mp3' => $this->videoRules(),
            'img-convert' => $this->converterRules(),
            'img-compress' => $this->compressorRules(),
        };
    }

    /**
     * Get custom messages for validator errors.
     */
    public function messages(): array
    {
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
                if ($this->route('toolId') === 'vid-mp3' || $validator->errors()->has('files')) {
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
