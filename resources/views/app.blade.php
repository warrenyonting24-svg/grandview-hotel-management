<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                let appearance = '{{ $appearance ?? "system" }}';
                try {
                    const stored = localStorage.getItem('appearance');
                    if (stored) {
                        appearance = stored;
                    }
                } catch (e) {}

                const isDark = appearance === 'dark' || (appearance === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
                if (isDark) {
                    document.documentElement.classList.add('dark');
                    document.documentElement.style.colorScheme = 'dark';
                } else {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.style.colorScheme = 'light';
                }
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: #F8F5EF;
            }

            html.dark {
                background-color: #0A1422;
            }

            @keyframes grandview-boot-glide {
                0% { transform: translateX(-100%); }
                50% { transform: translateX(40%); }
                100% { transform: translateX(250%); }
            }

            html.dark .grandview-boot-brand { color: #F8F5EF !important; }
            html.dark .grandview-boot-track { background-color: #1E334F !important; }
            html.dark .grandview-boot-text { color: #9BA3AF !important; }
            html.dark #grandview-boot-screen { background-color: #0A1422 !important; }
            html:not(.dark) #grandview-boot-screen { background-color: #F8F5EF !important; }

            @media (prefers-reduced-motion: reduce) {
                .grandview-boot-bar {
                    animation: none !important;
                    left: 0 !important;
                    width: 100% !important;
                    transform: none !important;
                }
            }
        </style>

        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        @fonts
        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600,700|playfair-display:400,500,600,700" rel="stylesheet" />

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>Grandview Hotel &amp; Suites</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        {{-- Initial application boot screen matching Grandview Hotel branding --}}
        <div id="grandview-boot-screen" style="position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:opacity 0.25s ease-out;pointer-events:none;">
            <div style="display:flex;flex-direction:column;align-items:center;text-align:center;">
                <div style="width:52px;height:52px;border-radius:14px;border:1px solid rgba(200,169,107,0.35);background-color:#7D1838;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,0.08);margin-bottom:18px;">
                    <span style="font-family:'Playfair Display',Georgia,serif;font-size:24px;font-weight:600;color:#F8F5EF;line-height:1;">G</span>
                </div>
                <div style="display:flex;flex-direction:column;align-items:center;line-height:1;margin-bottom:18px;">
                    <span style="font-family:'Playfair Display',Georgia,serif;font-size:16px;font-weight:600;letter-spacing:0.24em;color:#0F1C2E;" class="grandview-boot-brand">GRANDVIEW</span>
                    <span style="font-family:'Instrument Sans',ui-sans-serif,sans-serif;font-size:9px;font-weight:600;letter-spacing:0.32em;color:#C8A96B;text-transform:uppercase;margin-top:6px;">HOTEL &amp; SUITES</span>
                </div>
                <div style="position:relative;width:180px;height:2px;border-radius:9999px;background-color:#E9E2D7;overflow:hidden;margin-bottom:16px;" class="grandview-boot-track">
                    <div style="position:absolute;top:0;bottom:0;width:45%;background-color:#C8A96B;border-radius:9999px;animation:grandview-boot-glide 1.6s cubic-bezier(0.4,0,0.2,1) infinite;" class="grandview-boot-bar"></div>
                </div>
                <span style="font-family:'Instrument Sans',ui-sans-serif,sans-serif;font-size:11px;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;color:#606873;" class="grandview-boot-text">
                    Preparing your Grandview experience...
                </span>
            </div>
        </div>

        <x-inertia::app />
    </body>
</html>
