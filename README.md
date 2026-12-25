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

Cloudflare Workers と D1 を使用します。本番のカスタムドメインは `tm.ikura-hamu.work` です。
`ikura-hamu.work` のゾーンと Worker は同じ Cloudflare アカウントに置き、デプロイ用トークンに対象ゾーンの **Workers Routes Write** 権限を付けます。Cloudflare がこのホスト名の DNS と TLS 証明書を管理します。

デプロイ先を接続してから、Worker とマイグレーションを公開します。

```sh
pnpm exec void connect --platform cloudflare
pnpm exec void deploy --platform cloudflare
pnpm run owner you@example.com --remote
```

本番のログインとパスワード再設定には、本番 D1 に対する `--remote` 付きの初期化コマンドを使用します。初回のログインは、デプロイ後に表示される Worker の URL で確認します。

イベントと計測記録のスキーマは `db/schema.ts` にあります。認証テーブルを含む SQL マイグレーションは `pnpm exec void db generate` で生成し、変更と一緒にコミットしてください。

## コードチェックと自動デプロイ

```sh
pnpm run lint
pnpm run format
pnpm run format:check
```

GitHub Actions はプルリクエストと `main` への push で lint、整形チェック、型チェック、テスト、ビルドを実行します。 `main` のチェックが通ると、Void が Cloudflare Workers にデプロイします。Actions の画面からも `main` のワークフローを手動実行できます。

自動デプロイを有効にするには、GitHub リポジトリの **Settings → Secrets and variables → Actions** で次を設定します。

- **Repository secret `CLOUDFLARE_API_TOKEN`** に、対象アカウントの Workers と D1 を操作できる Cloudflare API トークンを登録します。初回デプロイでは Worker と D1 を作成できる権限が必要です。
- トークンが複数の Cloudflare アカウントにアクセスできる場合は、**Repository variable `CLOUDFLARE_ACCOUNT_ID`** に対象アカウント ID を設定します。

トークンを登録するまでは CI のみ動き、デプロイはスキップされます。本番 D1 の本人アカウントは初回デプロイ後に前節の `pnpm run owner … --remote` で一度作成します。

## AI からの操作

リモート MCP の URL は `https://tm.ikura-hamu.work/mcp` です。Claude のカスタムコネクタなど、Streamable HTTP と OAuth の動的クライアント登録（DCR）に対応するクライアントに追加します。Claude の設定で登録方式を選べる場合は **Automatic registration (DCR)** を選択します。実際に使える画面や操作はクライアント側の設定に依存します。

認可画面では Time Manager の本人アカウントでログインします。閲覧権限ではイベント・計測状態・日別と週別の集計、計測権限では開始と終了が使えます。許可した接続はアプリの **AI 接続** から取り消せます。取り消したクライアントを再び使う場合は、クライアント側で接続を追加し直してください。

日別タイムラインの **記録一覧** に操作履歴が表示されます。AI 操作の末尾の ID は **AI 接続** に表示される ID と照合できます。OAuth と履歴は既存の D1 を使い、追加の Worker や Durable Object は不要です。

MCP の認証には Better Auth の `mcp()` を使います。署名鍵は D1 の `jwks` に保存します。アクセストークンの有効期限は15分です。接続の取り消しをすぐに反映するため、リクエストごとに JWT の検証に加えて D1 で接続が有効か確認します。
