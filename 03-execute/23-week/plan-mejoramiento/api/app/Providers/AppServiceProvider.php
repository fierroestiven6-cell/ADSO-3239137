<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('information-requests', function ($request) {
            $key = (string) ($request->ip() ?? 'unknown');

            return [
                Limit::perMinute(3)->by('information-requests-minute:'.$key),
                Limit::perDay(10)->by('information-requests-day:'.$key),
            ];
        });
    }
}
