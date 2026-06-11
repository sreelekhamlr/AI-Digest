// background/gmail.ts

// Helper to safely convert Uint8Array to binary string in chunks to avoid stack overflow
function uint8ArrayToBinaryString(arr: Uint8Array): string {
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < arr.length; i += chunk) {
    const subArray = arr.subarray(i, i + chunk);
    binary += String.fromCharCode.apply(null, subArray as any);
  }
  return binary;
}

// Helper to base64 encode a UTF-8 string safely
function base64EncodeUtf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  const binary = uint8ArrayToBinaryString(bytes);
  return btoa(binary);
}

// Helper to base64url encode a string
function base64urlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  const binary = uint8ArrayToBinaryString(bytes);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Retrieves the OAuth2 auth token from Chrome's identity API.
 * @param interactive Whether to prompt the user with a sign-in dialog if needed.
 */
export async function getGmailAuthToken(interactive: boolean = false): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive }, (token) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else if (!token) {
        reject(new Error("Failed to retrieve Google Auth token."));
      } else {
        resolve(token);
      }
    });
  });
}

/**
 * Disconnects Gmail by removing the cached OAuth2 token and clearing sync preferences.
 */
export async function disconnectGmail(): Promise<void> {
  return new Promise((resolve) => {
    chrome.identity.getAuthToken({ interactive: false }, (token) => {
      if (token) {
        chrome.identity.removeCachedAuthToken({ token }, () => {
          resolve();
        });
      } else {
        resolve();
      }
    });
  });
}

/**
 * Fetches the connected Gmail account email address.
 * @param token OAuth2 access token.
 */
export async function fetchUserEmail(token: string): Promise<string> {
  const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: {
      "Authorization": `Bearer ${token}`
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch user email profile (HTTP ${response.status})`);
  }

  const data = await response.json();
  return data.email || "";
}

/**
 * Encodes and sends an HTML email via the Gmail API.
 * @param token OAuth2 access token.
 * @param to Recipient's email address.
 * @param subject Subject of the email.
 * @param htmlBody HTML email content.
 */
export async function sendEmail(
  token: string,
  to: string,
  subject: string,
  htmlBody: string
): Promise<{ id: string; threadId: string }> {
  // Construct the raw MIME email message
  const emailLines = [
    `To: ${to}`,
    `Subject: =?utf-8?B?${base64EncodeUtf8(subject)}?=`,
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=\"UTF-8\"",
    "Content-Transfer-Encoding: base64",
    "",
    base64EncodeUtf8(htmlBody),
  ];

  const rawMime = emailLines.join("\r\n");
  const base64SafeMessage = base64urlEncode(rawMime);

  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      raw: base64SafeMessage,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gmail API send failed (HTTP ${response.status}): ${errorText}`);
  }

  return response.json();
}
