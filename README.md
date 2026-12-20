# Time Manager

研究や勉強の時間を記録する、本人専用の Web アプリです。イベントごとに開始・終了を記録し、日別のタイムラインと日別・週別の合計を表示します。時刻表示は日本時間で、週は月曜始まりです。

## ローカル起動

Node.js 24.22 以降の 24 系、または 26.12 以降の 26 系を使います。

```sh
pnpm install --frozen-lockfile
pnpm exec void db migrate
pnpm run owner you@example.com
pnpm run dev
```

初期化コマンドでは12〜128文字のパスワードを端末で入力します。作成したメールアドレスとパスワードでログインしてください。同じコマンドを再実行するとパスワードが更新され、既存セッションが失効します。

```sh
pnpm test
pnpm run typecheck
pnpm run build
```

## Cloudflare デプロイ

Cloudflare Workers と D1 を使用します。デプロイ先を接続してから、Worker とマイグレーションを公開します。

```sh
pnpm exec void connect --platform cloudflare
pnpm exec void deploy --platform cloudflare
pnpm run owner you@example.com --remote
```

本番のログインとパスワード再設定には、本番 D1 に対する `--remote` 付きの初期化コマンドを使用します。初回のログインは、デプロイ後に表示される Worker の URL で確認します。

イベントと計測記録のスキーマは `db/schema.ts` にあります。認証テーブルを含む SQL マイグレーションは `pnpm exec void db generate` で生成し、変更と一緒にコミットしてください。
