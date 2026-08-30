<?php

namespace App\Http\Requests;

use App\Utils\PlatformDetector;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class StoreDownloadRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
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
        return [
            'url' => [
                'bail',
                'required',
                'string',
                'max:2048',
                'url:https',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (! is_string($value) || ! PlatformDetector::validate($value)) {
                        $fail('Please provide a valid URL from TikTok, YouTube, Instagram, or X.');
                    }
                },
            ],
            'quality' => ['sometimes', 'string', Rule::in(['360p', '480p', '720p', '1080p', 'audio'])],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'url.required' => 'Please provide a valid URL.',
            'url.url' => 'Please provide a valid URL using HTTPS.',
            'quality.in' => 'Please select a supported download quality.',
        ];
    }

    protected function failedValidation(Validator $validator): never
    {
        throw new HttpResponseException(response()->json([
            'status' => 'failed',
            'message' => $validator->errors()->first(),
            'error' => $validator->errors()->has('url') ? 'invalid_url' : 'invalid_request',
            'errors' => $validator->errors(),
        ], 422));
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('url'))) {
            $this->merge(['url' => trim($this->input('url'))]);
        }
    }
}
