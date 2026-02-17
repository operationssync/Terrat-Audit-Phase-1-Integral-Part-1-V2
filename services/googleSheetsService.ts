/**
 * Google Sheets OAuth2 and API Service using Google Identity Services
 * Handles authentication and data access to Google Sheets
 */

export interface GoogleSheetsToken {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  token_type: string;
}

export interface GoogleSheetsConnection {
  connected: boolean;
  email?: string;
  name?: string;
  picture?: string;
  lastSync?: string;
  token?: GoogleSheetsToken;
}

const STORAGE_KEY = 'google_sheets_oauth_token';
const GOOGLE_SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

// Get Google Client ID from environment or use default
const getGoogleClientId = (): string => {
  const envClientId = (process.env.GOOGLE_CLIENT_ID as string) || '';
  if (envClientId) return envClientId;

  // Fallback: try to get from localStorage (for backward compatibility)
  const stored = localStorage.getItem('google_sheets_client_id');
  return stored || '';
};

// Declare global Google types
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: { access_token: string; expires_in?: number }) => void;
            error_callback?: (error: any) => void;
          }) => {
            requestAccessToken: (options?: { prompt?: string }) => void;
          };
        };
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: {
              credential: string;
              client_id: string;
              select_by: string;
            }) => void;
          }) => void;
          prompt: (notification?: (notification: any) => void) => void;
          renderButton: (element: HTMLElement, config: {
            type: string;
            theme: string;
            size: string;
            text: string;
            shape: string;
            logo_alignment: string;
            width?: string;
            locale?: string;
          }) => void;
        };
      };
    };
  }
}

/**
 * Initialize Google Identity Services
 */
const initializeGoogleIdentity = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts) {
      resolve();
      return;
    }

    // Wait for Google Identity Services to load
    let attempts = 0;
    const maxAttempts = 50;
    const checkInterval = setInterval(() => {
      attempts++;
      if (window.google?.accounts) {
        clearInterval(checkInterval);
        resolve();
      } else if (attempts >= maxAttempts) {
        clearInterval(checkInterval);
        reject(new Error('Failed to load Google Identity Services'));
      }
    }, 100);
  });
};

/**
 * Sign in with Google using Google Identity Services
 */
export const signInWithGoogle = async (): Promise<void> => {
  const clientId = getGoogleClientId();

  if (!clientId) {
    throw new Error(
      'Google Client ID not configured. Please set GOOGLE_CLIENT_ID environment variable. ' +
      'Get your Client ID from: https://console.cloud.google.com/apis/credentials'
    );
  }

  await initializeGoogleIdentity();

  return new Promise((resolve, reject) => {
    if (!window.google?.accounts?.oauth2) {
      reject(new Error('Google Identity Services not available'));
      return;
    }

    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: [
        'https://www.googleapis.com/auth/spreadsheets.readonly',
        'https://www.googleapis.com/auth/spreadsheets',
        'https://www.googleapis.com/auth/drive.readonly',
        'https://www.googleapis.com/auth/drive.file',
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/userinfo.email'
      ].join(' '),
      callback: async (response) => {
        try {
          if (!response.access_token) {
            reject(new Error('No access token received'));
            return;
          }

          const token: GoogleSheetsToken = {
            access_token: response.access_token,
            expires_at: Date.now() + (response.expires_in || 3600) * 1000,
            token_type: 'Bearer',
          };

          // Save token
          localStorage.setItem(STORAGE_KEY, JSON.stringify(token));

          // Get user info
          try {
            const userInfo = await getUserInfo(token.access_token);
            const connection: GoogleSheetsConnection = {
              connected: true,
              email: userInfo.email,
              name: userInfo.name,
              picture: userInfo.picture,
              lastSync: new Date().toISOString(),
              token,
            };
            localStorage.setItem('google_sheets_connection', JSON.stringify(connection));
          } catch (error) {
            console.error('Failed to get user info:', error);
            // Still save connection even if user info fails
            const connection: GoogleSheetsConnection = {
              connected: true,
              lastSync: new Date().toISOString(),
              token,
            };
            localStorage.setItem('google_sheets_connection', JSON.stringify(connection));
          }

          // Dispatch event for UI update
          window.dispatchEvent(new CustomEvent('google-sheets-connected'));
          resolve();
        } catch (error) {
          reject(error);
        }
      },
      error_callback: (error) => {
        console.error('OAuth error:', error);

        // Provide more helpful error messages
        let errorMessage = 'Authentication failed';

        if (error.type === 'access_denied' || error.message?.includes('access_denied')) {
          errorMessage =
            'Accès refusé. Veuillez vérifier:\n\n' +
            '1. Que l\'écran de consentement OAuth est configuré dans Google Cloud Console\n' +
            '2. Que votre email est ajouté comme utilisateur de test (si l\'app est en mode test)\n' +
            '3. Que les origines JavaScript autorisées incluent: ' + window.location.origin + '\n' +
            '4. Que les APIs Google Sheets et Google Drive sont activées\n\n' +
            'Pour configurer:\n' +
            'https://console.cloud.google.com/apis/credentials/consent\n' +
            'https://console.cloud.google.com/apis/credentials';
        } else if (error.type === 'popup_closed_by_user') {
          errorMessage = 'Authentification annulée par l\'utilisateur';
        } else if (error.type) {
          errorMessage = `Erreur d'authentification: ${error.type}`;
        }

        reject(new Error(errorMessage));
      },
    });

    // Request access token (this will show the consent screen)
    tokenClient.requestAccessToken({ prompt: 'consent' });
  });
};

/**
 * Handle OAuth callback (for redirect flow)
 */
export const handleOAuthCallback = async (): Promise<boolean> => {
  return Promise.resolve(false);
};

/**
 * Get user info from Google
 */
export const getUserInfo = async (accessToken: string): Promise<{ email: string; name?: string; picture?: string }> => {
  const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to get user info');
  }

  return await response.json();
};

/**
 * Get current connected user profile
 */
export const getCurrentUserProfile = (): { name: string; email: string; picture?: string } | null => {
  const connStr = localStorage.getItem('google_sheets_connection');
  if (!connStr) return null;
  try {
    const conn = JSON.parse(connStr);
    if (!conn.connected) return null;
    return {
      name: conn.name || 'Utilisateur Google',
      email: conn.email || '',
      picture: conn.picture
    };
  } catch {
    return null;
  }
};

/**
 * Refresh current user profile from Google
 */
export const refreshSessionProfile = async (): Promise<{ name: string; email: string; picture?: string } | null> => {
  try {
    const token = await getValidToken();
    if (!token) return null;

    const userInfo = await getUserInfo(token);

    // Update storage
    const connStr = localStorage.getItem('google_sheets_connection');
    if (connStr) {
      const conn = JSON.parse(connStr);
      conn.name = userInfo.name;
      conn.email = userInfo.email;
      conn.picture = userInfo.picture;
      localStorage.setItem('google_sheets_connection', JSON.stringify(conn));
    }

    return {
      name: userInfo.name || 'Utilisateur Google',
      email: userInfo.email,
      picture: userInfo.picture
    };
  } catch (error) {
    console.error('Failed to refresh profile:', error);
    return getCurrentUserProfile();
  }
};

/**
 * Get stored token, refresh if needed
 */
const getValidToken = async (): Promise<string | null> => {
  const tokenStr = localStorage.getItem(STORAGE_KEY);
  if (!tokenStr) return null;

  try {
    const token: GoogleSheetsToken = JSON.parse(tokenStr);

    // Check if token is expired (with 5 minute buffer)
    if (Date.now() >= token.expires_at - 5 * 60 * 1000) {
      // For Google Identity Services, we need to request a new token
      // Try to get a new token silently first
      try {
        await requestNewToken(false);
        const newTokenStr = localStorage.getItem(STORAGE_KEY);
        if (newTokenStr) {
          const newToken: GoogleSheetsToken = JSON.parse(newTokenStr);
          return newToken.access_token;
        }
      } catch {
        // Silent refresh failed, user needs to re-authenticate
        return null;
      }
    }

    return token.access_token;
  } catch (error) {
    console.error('Error reading token:', error);
    return null;
  }
};

/**
 * Request a new access token (silent or with prompt)
 */
const requestNewToken = async (prompt: boolean = false): Promise<void> => {
  const clientId = getGoogleClientId();
  if (!clientId || !window.google?.accounts?.oauth2) {
    throw new Error('Google Identity Services not available');
  }

  await initializeGoogleIdentity();

  return new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: [
        'https://www.googleapis.com/auth/spreadsheets.readonly',
        'https://www.googleapis.com/auth/spreadsheets',
        'https://www.googleapis.com/auth/drive.readonly',
        'https://www.googleapis.com/auth/drive.file'
      ].join(' '),
      callback: (response) => {
        const token: GoogleSheetsToken = {
          access_token: response.access_token,
          expires_at: Date.now() + (response.expires_in || 3600) * 1000,
          token_type: 'Bearer',
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(token));

        // Update connection info
        const connectionStr = localStorage.getItem('google_sheets_connection');
        if (connectionStr) {
          const connection: GoogleSheetsConnection = JSON.parse(connectionStr);
          connection.token = token;
          connection.lastSync = new Date().toISOString();
          localStorage.setItem('google_sheets_connection', JSON.stringify(connection));
        }

        resolve();
      },
      error_callback: (error) => {
        reject(error);
      },
    });

    tokenClient.requestAccessToken({ prompt: prompt ? 'consent' : '' });
  });
};

/**
 * Get connection status
 */
export const getGoogleSheetsConnection = (): GoogleSheetsConnection => {
  const connectionStr = localStorage.getItem('google_sheets_connection');
  if (connectionStr) {
    return JSON.parse(connectionStr);
  }

  const tokenStr = localStorage.getItem(STORAGE_KEY);
  return {
    connected: !!tokenStr,
  };
};

/**
 * Disconnect Google Sheets
 */
export const disconnectGoogleSheets = (): void => {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem('google_sheets_connection');
  window.dispatchEvent(new CustomEvent('google-sheets-disconnected'));
};

/**
 * Read data from a Google Sheet
 */
export const readSheetData = async (
  spreadsheetId: string,
  range: string = 'A1:Z1000'
): Promise<any[][]> => {
  const accessToken = await getValidToken();
  if (!accessToken) {
    throw new Error('Not authenticated. Please connect to Google Sheets first.');
  }

  try {
    const url = `${GOOGLE_SHEETS_API_BASE}/${spreadsheetId}/values/${range}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        // Token expired, try to refresh
        try {
          await requestNewToken(true);
          // Retry with new token
          const newToken = await getValidToken();
          if (newToken) {
            const retryResponse = await fetch(url, {
              headers: {
                Authorization: `Bearer ${newToken}`,
              },
            });
            if (!retryResponse.ok) {
              throw new Error(`Failed to read sheet: ${retryResponse.statusText}`);
            }
            const data = await retryResponse.json();
            return data.values || [];
          }
        } catch {
          disconnectGoogleSheets();
          throw new Error('Authentication expired. Please reconnect.');
        }
      }
      throw new Error(`Failed to read sheet: ${response.statusText}`);
    }

    const data = await response.json();
    return data.values || [];
  } catch (error) {
    console.error('Error reading sheet:', error);
    throw error;
  }
};

/**
 * Write data to a Google Sheet
 */
export const writeSheetData = async (
  spreadsheetId: string,
  range: string,
  values: any[][]
): Promise<void> => {
  const accessToken = await getValidToken();
  if (!accessToken) {
    throw new Error('Not authenticated. Please connect to Google Sheets first.');
  }

  try {
    const url = `${GOOGLE_SHEETS_API_BASE}/${spreadsheetId}/values/${range}?valueInputOption=RAW`;
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values,
      }),
    });

    if (!response.ok) {
      if (response.status === 401) {
        try {
          await requestNewToken(true);
          const newToken = await getValidToken();
          if (newToken) {
            const retryResponse = await fetch(url, {
              method: 'PUT',
              headers: {
                Authorization: `Bearer ${newToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ values }),
            });
            if (!retryResponse.ok) {
              throw new Error(`Failed to write sheet: ${retryResponse.statusText}`);
            }
            return;
          }
        } catch {
          disconnectGoogleSheets();
          throw new Error('Authentication expired. Please reconnect.');
        }
      }
      throw new Error(`Failed to write sheet: ${response.statusText}`);
    }
  } catch (error) {
    console.error('Error writing sheet:', error);
    throw error;
  }
};

/**
 * Append data to a Google Sheet
 */
export const appendSheetData = async (
  spreadsheetId: string,
  range: string,
  values: any[][]
): Promise<void> => {
  const accessToken = await getValidToken();
  if (!accessToken) {
    throw new Error('Not authenticated. Please connect to Google Sheets first.');
  }

  try {
    const url = `${GOOGLE_SHEETS_API_BASE}/${spreadsheetId}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values,
      }),
    });

    if (!response.ok) {
      if (response.status === 401) {
        try {
          await requestNewToken(true);
          const newToken = await getValidToken();
          if (newToken) {
            const retryResponse = await fetch(url, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${newToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ values }),
            });
            if (!retryResponse.ok) {
              throw new Error(`Failed to append to sheet: ${retryResponse.statusText}`);
            }
            return;
          }
        } catch {
          disconnectGoogleSheets();
          throw new Error('Authentication expired. Please reconnect.');
        }
      }
      throw new Error(`Failed to append to sheet: ${response.statusText}`);
    }
  } catch (error) {
    console.error('Error appending to sheet:', error);
    throw error;
  }
};

/**
 * List available spreadsheets
 */
export const listSpreadsheets = async (): Promise<Array<{ id: string; name: string }>> => {
  const accessToken = await getValidToken();
  if (!accessToken) {
    throw new Error('Not authenticated. Please connect to Google Sheets first.');
  }

  try {
    const response = await fetch(
      'https://www.googleapis.com/drive/v3/files?q=mimeType="application/vnd.google-apps.spreadsheet"&fields=files(id,name)',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      if (response.status === 401) {
        try {
          await requestNewToken(true);
          const newToken = await getValidToken();
          if (newToken) {
            const retryResponse = await fetch(
              'https://www.googleapis.com/drive/v3/files?q=mimeType="application/vnd.google-apps.spreadsheet"&fields=files(id,name)',
              {
                headers: {
                  Authorization: `Bearer ${newToken}`,
                },
              }
            );
            if (!retryResponse.ok) {
              throw new Error(`Failed to list spreadsheets: ${retryResponse.statusText}`);
            }
            const data = await retryResponse.json();
            return data.files || [];
          }
        } catch {
          disconnectGoogleSheets();
          throw new Error('Authentication expired. Please reconnect.');
        }
      }
      throw new Error(`Failed to list spreadsheets: ${response.statusText}`);
    }

    const data = await response.json();
    return data.files || [];
  } catch (error) {
    console.error('Error listing spreadsheets:', error);
    throw error;
  }
};

/**
 * List spreadsheets in a specific folder
 */
export const listSpreadsheetsInFolder = async (folderId: string): Promise<Array<{ id: string; name: string }>> => {
  const accessToken = await getValidToken();
  if (!accessToken) {
    throw new Error('Not authenticated. Please connect to Google Sheets first.');
  }

  try {
    const query = `'${folderId}' in parents and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      if (response.status === 401) {
        try {
          await requestNewToken(true);
          const newToken = await getValidToken();
          if (newToken) {
            const retryResponse = await fetch(
              `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`,
              {
                headers: {
                  Authorization: `Bearer ${newToken}`,
                },
              }
            );
            if (!retryResponse.ok) {
              throw new Error(`Failed to list spreadsheets in folder: ${retryResponse.statusText}`);
            }
            const data = await retryResponse.json();
            return data.files || [];
          }
        } catch {
          disconnectGoogleSheets();
          throw new Error('Authentication expired. Please reconnect.');
        }
      }
      throw new Error(`Failed to list spreadsheets in folder: ${response.statusText}`);
    }

    const data = await response.json();
    return data.files || [];
  } catch (error) {
    console.error('Error listing spreadsheets in folder:', error);
    throw error;
  }
};

/**
 * List available folders
 */
export const listFolders = async (): Promise<Array<{ id: string; name: string }>> => {
  const accessToken = await getValidToken();
  if (!accessToken) {
    throw new Error('Not authenticated. Please connect to Google Sheets first.');
  }

  try {
    const response = await fetch(
      'https://www.googleapis.com/drive/v3/files?q=mimeType="application/vnd.google-apps.folder" and trashed=false&fields=files(id,name)',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      if (response.status === 401) {
        try {
          await requestNewToken(true);
          const newToken = await getValidToken();
          if (newToken) {
            const retryResponse = await fetch(
              'https://www.googleapis.com/drive/v3/files?q=mimeType="application/vnd.google-apps.folder" and trashed=false&fields=files(id,name)',
              {
                headers: {
                  Authorization: `Bearer ${newToken}`,
                },
              }
            );
            if (!retryResponse.ok) {
              throw new Error(`Failed to list folders: ${retryResponse.statusText}`);
            }
            const data = await retryResponse.json();
            return data.files || [];
          }
        } catch {
          disconnectGoogleSheets();
          throw new Error('Authentication expired. Please reconnect.');
        }
      }
      throw new Error(`Failed to list folders: ${response.statusText}`);
    }

    const data = await response.json();
    return data.files || [];
  } catch (error) {
    console.error('Error listing folders:', error);
    throw error;
  }
};

/**
 * Check if Google Client ID is configured
 */
export const isGoogleClientIdConfigured = (): boolean => {
  return !!getGoogleClientId();
};

/**
 * Create a new spreadsheet in a specific folder
 */
export const createSpreadsheet = async (title: string, folderId: string): Promise<string> => {
  const accessToken = await getValidToken();
  if (!accessToken) {
    throw new Error('Not authenticated. Please connect to Google Sheets first.');
  }

  try {
    const response = await fetch(
      'https://www.googleapis.com/drive/v3/files',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: title,
          mimeType: 'application/vnd.google-apps.spreadsheet',
          parents: [folderId]
        })
      }
    );

    if (!response.ok) {
      // Only Basic retry logic here for brevity, assuming token is valid from getValidToken
      throw new Error(`Failed to create spreadsheet: ${response.statusText}`);
    }

    const data = await response.json();
    return data.id;
  } catch (error) {
    console.error('Error creating spreadsheet:', error);
    throw error;
  }
};

/**
 * Initialize the spreadsheet with required sheets and headers
 */
/**
 * Ensure the spreadsheet has the required structure (idempotent)
 */
export const ensureSheetStructure = async (spreadsheetId: string): Promise<void> => {
  const accessToken = await getValidToken();
  if (!accessToken) throw new Error('Not authenticated.');

  // 1. Get existing sheets
  const metaResponse = await fetch(`${GOOGLE_SHEETS_API_BASE}/${spreadsheetId}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!metaResponse.ok) throw new Error("Failed to fetch spreadsheet metadata");

  const meta = await metaResponse.json();
  const existingSheets = meta.sheets.map((s: any) => s.properties.title);

  const requests: any[] = [];

  // 2. Add missing sheets
  if (!existingSheets.includes("Regulatory Bodies")) {
    requests.push({ addSheet: { properties: { title: "Regulatory Bodies" } } });
  }
  if (!existingSheets.includes("Client List")) {
    requests.push({ addSheet: { properties: { title: "Client List" } } });
  }
  if (!existingSheets.includes("Links to Track")) {
    requests.push({ addSheet: { properties: { title: "Links to Track" } } });
  }
  if (!existingSheets.includes("Parts")) {
    requests.push({ addSheet: { properties: { title: "Parts" } } });
  }
  if (!existingSheets.includes("Scanned Regulations")) {
    requests.push({ addSheet: { properties: { title: "Scanned Regulations" } } });
  }

  // 3. Execute sheet creation if needed
  if (requests.length > 0) {
    await fetch(`${GOOGLE_SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ requests })
    });
  }

  // 4. Update Headers (only if we created them OR just to be safe, we can write headers blindly if they are empty, but here we just write them)
  // Writing headers to A1:X1 is generally safe to do idempotent-ish.
  await writeSheetData(spreadsheetId, "'Regulatory Bodies'!A1:C1", [['Acronym/Initials', 'Full Regulatory Body Name', 'Official Link']]);
  await writeSheetData(spreadsheetId, "'Client List'!A1:E1", [['Client Name', 'Email', 'Google Drive Info', 'Client Level', 'Affected Parts']]);
  await writeSheetData(spreadsheetId, "'Links to Track'!A1:D1", [['Title', 'Regulatory Body', 'Link to Track', 'Description']]);
  await writeSheetData(spreadsheetId, "'Parts'!A1:B1", [['Part Name', 'Description']]);
  await writeSheetData(spreadsheetId, "'Scanned Regulations'!A1:G1", [['Date', 'Regulatory Body', 'Reference', 'Title', 'Source', 'Summary', 'URL']]);
};

/**
 * Initialize the spreadsheet with required sheets and headers (Deprecated, use ensureSheetStructure)
 */
export const initializeSheetStructure = ensureSheetStructure;

/**
 * Get Links to Track
 */
export const getLinksToTrack = async (spreadsheetId: string): Promise<Array<{ title: string, body: string, url: string, description: string }>> => {
  const data = await readSheetData(spreadsheetId, "'Links to Track'!A2:D100");
  return data.map(row => {
    // Check for legacy format: [Body, Link, Description] vs New: [Title, Body, Link, Description]
    // If 2nd column looks like a URL, it's likely legacy (Body is 1st col).
    const isLegacy = row[1] && (row[1].startsWith('http') || row[1].startsWith('www'));

    if (isLegacy) {
      return {
        title: '', // No title for legacy
        body: row[0] || '',
        url: row[1] || '',
        description: row[2] || ''
      };
    }

    return {
      title: row[0] || '',
      body: row[1] || '',
      url: row[2] || '',
      description: row[3] || ''
    };
  }).filter(l => l.url); // Only valid URLs
};

/**
 * Save Scanned Regulation
 */
export const saveScannedRegulation = async (spreadsheetId: string, reg: any) => {
  // ['Date', 'Regulatory Body', 'Reference', 'Title', 'Source', 'Summary', 'URL']
  const row = [
    reg.date,
    reg.body,
    reg.reference,
    reg.title,
    reg.source,
    reg.summary,
    reg.url
  ];
  // Append to sheet
  await appendSheetData(spreadsheetId, "'Scanned Regulations'!A:G", [row]);
};

/**
 * Get Scanned Regulations
 */
export const getScannedRegulations = async (spreadsheetId: string): Promise<any[]> => {
  try {
    const data = await readSheetData(spreadsheetId, "'Scanned Regulations'!A2:G1000");
    return data.map((row, index) => ({
      date: row[0] || '',
      body: row[1] || '',
      reference: row[2] || '',
      title: row[3] || '',
      source: row[4] || 'Autre',
      summary: row[5] || '',
      url: row[6] || '',
      id: `sheet-reg-${index}` // Generate a stable ID based on row index
    })).filter(r => r.title); // Filter out empty rows
  } catch (error) {
    console.error('Error fetching scanned regulations:', error);
    return [];
  }
};
