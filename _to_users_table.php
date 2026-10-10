[1mdiff --git a/.env.example b/.env.example[m
[1mindex 40bb13b..137ef3f 100644[m
[1m--- a/.env.example[m
[1m+++ b/.env.example[m
[36m@@ -1,4 +1,4 @@[m
[31m-APP_NAME=Laravel[m
[32m+[m[32mAPP_NAME="Grandview Hotel & Suites"[m
 APP_ENV=local[m
 APP_KEY=[m
 APP_DEBUG=true[m
[36m@@ -20,12 +20,12 @@[m [mLOG_STACK=single[m
 LOG_DEPRECATIONS_CHANNEL=null[m
 LOG_LEVEL=debug[m
 [m
[31m-DB_CONNECTION=sqlite[m
[31m-# DB_HOST=127.0.0.1[m
[31m-# DB_PORT=3306[m
[31m-# DB_DATABASE=laravel[m
[31m-# DB_USERNAME=root[m
[31m-# DB_PASSWORD=[m
[32m+[m[32mDB_CONNECTION=mysql[m
[32m+[m[32mDB_HOST=127.0.0.1[m
[32m+[m[32mDB_PORT=3306[m
[32m+[m[32mDB_DATABASE=hotel_management[m
[32m+[m[32mDB_USERNAME=root[m
[32m+[m[32mDB_PASSWORD=[m
 [m
 SESSION_DRIVER=database[m
 SESSION_LIFETIME=120[m
[36m@@ -47,13 +47,9 @@[m [mREDIS_HOST=127.0.0.1[m
 REDIS_PASSWORD=null[m
 REDIS_PORT=6379[m
 [m
[31m-MAIL_MAILER=log[m
[31m-MAIL_SCHEME=null[m
[31m-MAIL_HOST=127.0.0.1[m
[31m-MAIL_PORT=2525[m
[31m-MAIL_USERNAME=null[m
[31m-MAIL_PASSWORD=null[m
[31m-MAIL_FROM_ADDRESS="hello@example.com"[m
[32m+[m[32mMAIL_MAILER=resend[m
[32m+[m[32mRESEND_API_KEY=[m
[32m+[m[32mMAIL_FROM_ADDRESS=[m
 MAIL_FROM_NAME="${APP_NAME}"[m
 [m
 AWS_ACCESS_KEY_ID=[m
[36m@@ -62,4 +58,4 @@[m [mAWS_DEFAULT_REGION=us-east-1[m
 AWS_BUCKET=[m
 AWS_USE_PATH_STYLE_ENDPOINT=false[m
 [m
[31m-VITE_APP_NAME="${APP_NAME}"[m
[32m+[m[32mVITE_APP_NAME="${APP_NAME}"[m
\ No newline at end of file[m
