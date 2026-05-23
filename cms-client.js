/**
 * cms-client.js
 *
 * CMS REST API クライアント
 *
 * AEM の場合のイメージ:
 *   BASE_URL = "https://your-aem-host"
 *   エンドポイント例: /content/mysite/en/articles.model.json
 *
 * このファイルでは JSONPlaceholder を「モックCMS」として使い、
 * 本番AEM と同じ構造で API を叩く方法を学ぶ。
 */

const CMS_CONFIG = {
  // ここを AEM ホストに差し替えるだけで本番に切り替えられる
  baseUrl: "https://jsonplaceholder.typicode.com",

  // AEM の場合: { Authorization: "Bearer <token>" } や Basic 認証
  // Bearer トークン: ログイン後に発行されるアクセストークン
  // Basic 認証: btoa("username:password") でエンコードした文字列
  headers: {
    "Content-Type": "application/json",
    // "Authorization": "Bearer YOUR_TOKEN_HERE",  // AEM の場合はここを有効化
  },
};

/**
 * CMS API へのリクエストを共通化するベース関数
 *
 * @param {string} path     - APIのパス (例: "/posts", "/content/articles.model.json")
 * @param {object} options  - fetch() に渡す追加オプション
 * @returns {Promise<any>}  - パース済みのJSONレスポンス
 */
async function cmsRequest(path, options = {}) {
  const url = CMS_CONFIG.baseUrl + path;

  // --- ① リクエスト構築 ---
  const requestOptions = {
    method: options.method || "GET",
    headers: {
      ...CMS_CONFIG.headers,  // 共通ヘッダー(認証など)をマージ
      ...options.headers,     // 呼び出し元が追加したいヘッダー
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  };

  console.group(`[CMS Request] ${requestOptions.method} ${url}`);
  console.log("Headers:", requestOptions.headers);
  if (requestOptions.body) console.log("Body:", requestOptions.body);

  try {
    // --- ② HTTP リクエスト送信 ---
    const response = await fetch(url, requestOptions);

    // --- ③ ステータスコード確認 ---
    // 200-299 → 成功, 400台 → クライアントエラー, 500台 → サーバーエラー
    console.log(`Status: ${response.status} ${response.statusText}`);
    console.groupEnd();

    if (!response.ok) {
      // ok = false のとき (4xx, 5xx) はエラーとして扱う
      throw new CmsApiError(response.status, response.statusText, url);
    }

    // --- ④ レスポンスをJSONにパース ---
    const data = await response.json();
    return data;

  } catch (error) {
    console.groupEnd();
    if (error instanceof CmsApiError) throw error;

    // ネットワークエラー(オフライン・CORSなど)
    throw new Error(`ネットワークエラー: ${error.message}`);
  }
}

/**
 * CMS API エラーを表すカスタムエラークラス
 */
class CmsApiError extends Error {
  constructor(status, statusText, url) {
    super(`API エラー: ${status} ${statusText} (${url})`);
    this.status = status;
    this.name = "CmsApiError";

    // よくあるステータスコードの意味
    this.hint = {
      400: "リクエストの形式が間違っています",
      401: "認証が必要です (APIキーやトークンを確認)",
      403: "アクセス権限がありません",
      404: "コンテンツが見つかりません (パスを確認)",
      500: "サーバー内部エラー",
    }[status] || "予期しないエラー";
  }
}

// =============================================================
// コンテンツ取得API (AEM の Content Services 相当)
// =============================================================

/**
 * 記事一覧を取得
 * AEM の例: GET /content/mysite/en/articles.model.json
 */
async function getArticles({ limit = 10, page = 1 } = {}) {
  // クエリパラメータ: ?_limit=10&_page=1
  const params = new URLSearchParams({ _limit: limit, _page: page });
  return cmsRequest(`/posts?${params}`);
}

/**
 * 記事1件を取得
 * AEM の例: GET /content/mysite/en/articles/my-article.model.json
 *
 * @param {number|string} id - 記事ID またはスラッグ
 */
async function getArticle(id) {
  return cmsRequest(`/posts/${id}`);
}

/**
 * 著者情報を取得 (AEM で言うユーザー/作者メタデータ相当)
 *
 * @param {number} userId
 */
async function getAuthor(userId) {
  return cmsRequest(`/users/${userId}`);
}

/**
 * 記事に紐づくコメントを取得
 * AEM の例: GET /content/mysite/en/articles/my-article/comments.model.json
 *
 * @param {number} articleId
 */
async function getComments(articleId) {
  return cmsRequest(`/posts/${articleId}/comments`);
}
