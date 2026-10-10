<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>@yield('code', 'Notice') — @yield('title', 'Grandview Hotel & Suites')</title>

        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">

        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600,700|playfair-display:400,500,600,700" rel="stylesheet" />

        <style>
            *, ::after, ::before { box-sizing: border-box; margin: 0; padding: 0; }
            body {
                font-family: 'Instrument Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                background-color: #F8F5EF;
                color: #0F1C2E;
                min-height: 100vh;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                -webkit-font-smoothing: antialiased;
            }
            @media (prefers-color-scheme: dark) {
                body {
                    background-color: #0A1422;
                    color: #F8F5EF;
                }
            }
            .header-bar {
                border-bottom: 1px solid rgba(200, 169, 107, 0.25);
                padding: 16px 24px;
                background-color: rgba(255, 255, 255, 0.6);
                backdrop-filter: blur(8px);
            }
            @media (prefers-color-scheme: dark) {
                .header-bar {
                    background-color: rgba(10, 20, 34, 0.7);
                    border-bottom-color: #1E334F;
                }
            }
            .container {
                max-width: 1100px;
                margin: 0 auto;
                display: flex;
                align-items: center;
                justify-content: space-between;
            }
            .brand-link {
                display: flex;
                align-items: center;
                gap: 12px;
                text-decoration: none;
                color: inherit;
            }
            .brand-monogram {
                width: 40px;
                height: 40px;
                border-radius: 12px;
                border: 1px solid rgba(200, 169, 107, 0.4);
                background-color: #7D1838;
                color: #F8F5EF;
                display: flex;
                align-items: center;
                justify-content: center;
                font-family: 'Playfair Display', Georgia, serif;
                font-size: 20px;
                font-weight: 600;
            }
            .brand-text {
                display: flex;
                flex-direction: column;
                line-height: 1;
            }
            .brand-name {
                font-family: 'Playfair Display', Georgia, serif;
                font-size: 16px;
                font-weight: 600;
                letter-spacing: 0.2em;
            }
            .brand-sub {
                font-size: 8.5px;
                font-weight: 600;
                letter-spacing: 0.28em;
                color: #C8A96B;
                text-transform: uppercase;
                margin-top: 4px;
            }
            .card-wrapper {
                flex: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 40px 16px;
            }
            .card {
                background-color: rgba(255, 255, 255, 0.95);
                border: 1px solid rgba(200, 169, 107, 0.3);
                border-radius: 20px;
                padding: 40px 32px;
                max-width: 540px;
                width: 100%;
                text-align: center;
                box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05);
            }
            @media (prefers-color-scheme: dark) {
                .card {
                    background-color: rgba(15, 28, 46, 0.95);
                    border-color: #1E334F;
                    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.4);
                }
            }
            .status-badge {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                border-radius: 9999px;
                border: 1px solid rgba(200, 169, 107, 0.4);
                background-color: rgba(200, 169, 107, 0.12);
                color: #8C6D27;
                padding: 5px 14px;
                font-size: 11px;
                font-weight: 600;
                letter-spacing: 0.1em;
                text-transform: uppercase;
                margin-bottom: 16px;
            }
            @media (prefers-color-scheme: dark) {
                .status-badge {
                    background-color: rgba(200, 169, 107, 0.2);
                    color: #C8A96B;
                }
            }
            .error-title {
                font-family: 'Playfair Display', Georgia, serif;
                font-size: 26px;
                font-weight: 600;
                letter-spacing: -0.01em;
                margin-bottom: 12px;
            }
            .gold-divider {
                width: 48px;
                height: 2px;
                border-radius: 9999px;
                background-color: #C8A96B;
                margin: 0 auto 16px;
            }
            .error-message {
                font-size: 14px;
                line-height: 1.6;
                color: #606873;
                max-width: 420px;
                margin: 0 auto 28px;
            }
            @media (prefers-color-scheme: dark) {
                .error-message {
                    color: #9BA3AF;
                }
            }
            .btn-group {
                display: flex;
                flex-direction: column;
                gap: 12px;
                justify-content: center;
            }
            @media (min-width: 480px) {
                .btn-group {
                    flex-direction: row;
                }
            }
            .btn-primary {
                background-color: #7D1838;
                color: #ffffff;
                text-decoration: none;
                border: none;
                padding: 12px 24px;
                border-radius: 12px;
                font-size: 13px;
                font-weight: 500;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                cursor: pointer;
                transition: background-color 0.15s ease;
            }
            .btn-primary:hover {
                background-color: #63122B;
            }
            .btn-secondary {
                background-color: transparent;
                color: inherit;
                text-decoration: none;
                border: 1px solid rgba(200, 169, 107, 0.4);
                padding: 12px 20px;
                border-radius: 12px;
                font-size: 13px;
                font-weight: 500;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                cursor: pointer;
                transition: background-color 0.15s ease, border-color 0.15s ease;
            }
            .btn-secondary:hover {
                border-color: #C8A96B;
                background-color: rgba(200, 169, 107, 0.1);
            }
            .concierge-footer {
                margin-top: 24px;
                padding-top: 20px;
                border-top: 1px solid #EFEAE1;
                font-size: 12px;
                color: #8A929E;
            }
            @media (prefers-color-scheme: dark) {
                .concierge-footer {
                    border-top-color: #1E334F;
                    color: #64748B;
                }
            }
            .site-footer {
                border-top: 1px solid rgba(200, 169, 107, 0.2);
                padding: 16px;
                text-align: center;
                font-size: 12px;
                color: #8A929E;
            }
        </style>
    </head>
    <body>
        <header class="header-bar">
            <div class="container">
                <a href="/" class="brand-link">
                    <div class="brand-monogram">G</div>
                    <div class="brand-text">
                        <span class="brand-name">GRANDVIEW</span>
                        <span class="brand-sub">HOTEL &amp; SUITES</span>
                    </div>
                </a>
            </div>
        </header>

        <main class="card-wrapper">
            <div class="card">
                <div class="status-badge">
                    <span>HTTP @yield('code')</span>
                    <span>•</span>
                    <span>Notice</span>
                </div>

                <h1 class="error-title">@yield('title')</h1>
                <div class="gold-divider"></div>

                <p class="error-message">@yield('message')</p>

                <div class="btn-group">
                    <a href="/dashboard" class="btn-primary">Return to Dashboard</a>
                    <button onclick="window.history.length > 1 ? window.history.back() : window.location.href='/'" class="btn-secondary">Go Back</button>
                </div>

                <div class="concierge-footer">
                    Front Desk Assistance: +63 (2) 8123-4567 • concierge@grandviewhotel.com
                </div>
            </div>
        </main>

        <footer class="site-footer">
            Grandview Hotel &amp; Suites • 100 Grand Boulevard, Bonifacio Global City, Metro Manila
        </footer>
    </body>
</html>
