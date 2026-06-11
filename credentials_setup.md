# Google Cloud OAuth2 Credentials Setup Guide

To enable email delivery in the **AI Digest Chrome Extension**, you must set up an OAuth 2.0 client credential in the Google Cloud Console. This allows the extension to securely sign into your Google account and send the weekly digest email using the official Gmail API (Manifest V3 compatible, serverless).

Follow these step-by-step instructions to configure your project.

---

## Step 1: Create a Google Cloud Project

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Log in with the Google Account (Gmail) you wish to use for receiving and sending the digests.
3. Click the **Project Dropdown** at the top left of the screen and select **New Project**.
4. Name the project `AI Digest Extension` and click **Create**. Wait for the project to finish initializing.

---

## Step 2: Configure the OAuth Consent Screen

1. In the left-hand navigation sidebar, click on **APIs & Services** > **OAuth consent screen**.
2. For **User Type**, select **External** (this allows you to register any testing account). Click **Create**.
3. Fill out the **App Information**:
   - **App name**: `AI Digest`
   - **User support email**: Select your own Gmail address.
   - **Developer contact information**: Enter your own email address.
4. Click **Save and Continue**.
5. On the **Scopes** page:
   - Click **Add or Remove Scopes**.
   - In the search/filter box, search for `gmail.send`. Check the box for:
     `.../auth/gmail.send` (Send messages on your behalf)
   - Also search for and select:
     `email` (View your email address)
     `profile` (View your basic profile info)
   - Scroll to the bottom and click **Update**.
   - Verify the scopes are added to the list and click **Save and Continue**.
6. On the **Test users** page:
   - Click **Add Users**.
   - Enter the exact Gmail address you registered the project with (this will be the account that signs in and receives the email).
   - Click **Add** and then **Save and Continue**.
7. Review your configuration on the Summary page and click **Back to Dashboard**.

---

## Step 3: Enable the Gmail API

1. In the left navigation bar, go to **APIs & Services** > **Enabled APIs & Services**.
2. Click **+ ENABLE APIS AND SERVICES** at the top.
3. Search for `Gmail API`.
4. Click on **Gmail API** and click the blue **Enable** button.

---

## Step 4: Create Chrome Client Credentials

1. In the left navigation bar, click on **APIs & Services** > **Credentials**.
2. Click **+ Create Credentials** at the top of the screen and select **OAuth client ID**.
3. Under **Application type**, choose **Chrome app**.
4. Fill in the details:
   - **Name**: `AI Digest Extension Client`
   - **Application ID**: You must provide your Chrome Extension ID.
     - To find your Extension ID:
       1. Open Google Chrome and go to `chrome://extensions`.
       2. Toggle on **Developer mode** in the top right corner.
       3. Click **Load unpacked** and select your project's compiled `dist/` directory.
       4. Find **AI Digest** in the list of extensions. Copy the 32-character string labeled **ID** (e.g., `coajflbkkfmgmldm...`).
     - Paste this exact 32-character ID into the Google Cloud Console **Application ID** field.
5. Click **Create**. A modal will pop up with your **Client ID** (a long string ending in `.apps.googleusercontent.com`). Copy this Client ID.

---

## Step 5: Configure the Extension Manifest

1. In your project files, open the [manifest.json](file:///c:/Users/smahenderker/OneDrive%20-%20FactSet/CTX-G-Drive/smahenderker/AI%20Digest/src/manifest.json) file.
2. Locate the `oauth2` configuration block:
   ```json
   "oauth2": {
     "client_id": "YOUR_CLIENT_ID_PLACEHOLDER.apps.googleusercontent.com",
     "scopes": [
       "https://www.googleapis.com/auth/gmail.send",
       "https://www.googleapis.com/auth/userinfo.email"
     ]
   }
   ```
3. Replace `"YOUR_CLIENT_ID_PLACEHOLDER.apps.googleusercontent.com"` with your actual copied Client ID.
4. Save the file.

---

## Step 6: Reload the Extension

1. Go back to `chrome://extensions` in your browser.
2. Find the **AI Digest** extension card and click the **Reload icon** (curved arrow) in the bottom-right corner of the card.
3. This refreshes the manifest with your new client ID.

---

## Step 7: Authorize and Test

1. Click the **Extension Icon** in your Chrome toolbar to open the main feed.
2. Click the **Gear icon** in the top right header to open the Options page.
3. Scroll down to the **Gmail Connection & Weekly Digest** card.
4. Click the blue **Connect Gmail** button.
5. A Google Sign-In popup will appear. Select your Gmail account, click through the "Google hasn't verified this app" warning (click *Advanced* > *Go to AI Digest (unsafe)* since it is your own personal test app), and grant permissions.
6. The settings panel will refresh and show: `Connected as user@gmail.com`.
7. Test the email immediately by clicking **Send Now** (verify that the email arrives in your inbox), or check the HTML rendering by clicking **Preview Layout**.
