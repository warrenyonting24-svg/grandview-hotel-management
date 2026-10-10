<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Your Grandview Email Verification Code</title>
    <style>
        body {
            margin: 0;
            padding: 0;
            background-color: #F8F6F0;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            color: #1F2937;
            -webkit-font-smoothing: antialiased;
        }
        .container {
            max-width: 580px;
            margin: 40px auto;
            background-color: #FFFFFF;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 4px 20px rgba(15, 28, 46, 0.08);
            border: 1px solid #E5E0D8;
        }
        .header {
            background-color: #0F1C2E;
            padding: 36px 32px;
            text-align: center;
            border-bottom: 3px solid #C8A96B;
        }
        .brand-title {
            color: #FFFFFF;
            font-family: Georgia, 'Times New Roman', Times, serif;
            font-size: 24px;
            letter-spacing: 0.16em;
            margin: 0;
            font-weight: 600;
        }
        .brand-subtitle {
            color: #C8A96B;
            font-size: 11px;
            letter-spacing: 0.28em;
            text-transform: uppercase;
            margin-top: 6px;
            font-weight: 500;
        }
        .content {
            padding: 40px 36px;
        }
        .heading {
            font-family: Georgia, 'Times New Roman', Times, serif;
            font-size: 22px;
            color: #0F1C2E;
            margin-top: 0;
            margin-bottom: 16px;
            font-weight: 600;
        }
        .greeting {
            font-size: 16px;
            color: #1F2937;
            margin-bottom: 16px;
            font-weight: 500;
        }
        .lead-text {
            font-size: 15px;
            line-height: 1.6;
            color: #4B5563;
            margin-bottom: 28px;
        }
        .otp-box {
            background: linear-gradient(135deg, #FDFCFA 0%, #F5F1E8 100%);
            border: 2px dashed #C8A96B;
            border-radius: 10px;
            padding: 24px 20px;
            text-align: center;
            margin: 28px 0;
        }
        .otp-label {
            font-size: 11px;
            letter-spacing: 0.2em;
            text-transform: uppercase;
            color: #722F37;
            font-weight: 600;
            margin-bottom: 10px;
        }
        .otp-code {
            font-family: 'Courier New', Courier, monospace;
            font-size: 38px;
            font-weight: 700;
            letter-spacing: 0.25em;
            color: #0F1C2E;
            margin: 6px 0;
            padding-left: 0.25em;
        }
        .otp-expiry {
            font-size: 12px;
            color: #6B7280;
            margin-top: 8px;
        }
        .warning-card {
            background-color: #FEF2F2;
            border-left: 4px solid #722F37;
            padding: 14px 16px;
            border-radius: 0 8px 8px 0;
            margin: 24px 0;
        }
        .warning-text {
            font-size: 13px;
            line-height: 1.5;
            color: #991B1B;
            margin: 0;
        }
        .disclaimer-text {
            font-size: 13px;
            line-height: 1.5;
            color: #6B7280;
            margin-top: 24px;
            border-top: 1px solid #F3F4F6;
            padding-top: 18px;
        }
        .footer {
            background-color: #F9FAFB;
            padding: 24px 32px;
            text-align: center;
            border-top: 1px solid #E5E7EB;
            font-size: 12px;
            color: #9CA3AF;
            line-height: 1.6;
        }
        .footer strong {
            color: #4B5563;
        }
    </style>
</head>
<body>
    <div class="container">
        <!-- Brand Header -->
        <div class="header">
            <h1 class="brand-title">GRANDVIEW</h1>
            <div class="brand-subtitle">HOTEL &amp; SUITES</div>
        </div>

        <!-- Main Body -->
        <div class="content">
            <h2 class="heading">Verify your email address</h2>
            <div class="greeting">Hello {{ $name }},</div>
            <p class="lead-text">
                Thank you for choosing Grandview Hotel &amp; Suites. To complete your account registration and ensure secure access to our hotel portal, please enter the 6-digit verification code below.
            </p>

            <!-- Prominent OTP Code Box -->
            <div class="otp-box">
                <div class="otp-label">Email Verification Code</div>
                <div class="otp-code">{{ $otp }}</div>
                <div class="otp-expiry">This code expires in <strong>{{ $expiresMinutes }} minutes</strong>.</div>
            </div>

            <!-- Security Warning -->
            <div class="warning-card">
                <p class="warning-text">
                    <strong>Security Notice:</strong> Never share this verification code with anyone. Grandview Hotel &amp; Suites staff will never ask for your code.
                </p>
            </div>

            <!-- Ignore Note -->
            <p class="disclaimer-text">
                If you did not initiate registration for an account at Grandview Hotel &amp; Suites, you can safely disregard this email. No changes will be made to any existing account.
            </p>
        </div>

        <!-- Footer -->
        <div class="footer">
            <strong>Grandview Hotel &amp; Suites</strong><br>
            Grandview Boulevard · Central District<br>
            Guest Services: +63 (02) 8800-4726
        </div>
    </div>
</body>
</html>
