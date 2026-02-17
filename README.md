<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1dMd5P9Rgw_7_oRIrg7XmePZGWvibK27k

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Create a `.env.local` file in the root directory and set your environment variables:
   ```
   GEMINI_API_KEY=your_gemini_api_key_here
   GOOGLE_CLIENT_ID=your_google_oauth_client_id_here
   ```
3. To get a Google OAuth Client ID:
   - See detailed instructions in [GOOGLE_OAUTH_SETUP.md](GOOGLE_OAUTH_SETUP.md) for step-by-step guidance
   - Quick summary:
     - Enable Google Sheets API and Google Drive API
     - Configure OAuth Consent Screen → **Scopes page** → Click "+ ADD OR REMOVE SCOPES" → Add `spreadsheets` and `drive.readonly` scopes
     - Add test users (your email) if app is in testing mode
     - Create OAuth 2.0 Client ID with authorized JavaScript origins
     - Copy Client ID to `.env.local` as `GOOGLE_CLIENT_ID`
4. Run the app:
   `npm run dev`
