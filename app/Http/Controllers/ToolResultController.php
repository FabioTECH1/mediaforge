<?php

namespace App\Http\Controllers;

use App\Utils\ToolResultAccess;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class ToolResultController extends Controller
{
    public function show(string $toolId, string $jobId): Response
    {
        $data = Cache::get("tool_job_{$jobId}");

        if (is_array($data)) {
            abort_unless(($data['toolId'] ?? null) === $toolId, 404);

            if (ToolResultAccess::hasExpired($data)) {
                ToolResultAccess::expireToolJob($jobId, $data);
            }
        }

        return Inertia::render('ToolResultPage', [
            'toolId' => $toolId,
            'jobId' => $jobId,
        ]);
    }
}
