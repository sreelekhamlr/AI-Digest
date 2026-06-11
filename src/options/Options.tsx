// options/Options.tsx
import React, { useEffect, useState } from "react";
import { Save, CheckCircle, XCircle, Loader2, Sparkles, RefreshCw, Mail, Eye, Send, HelpCircle, ExternalLink, Lock } from "lucide-react";
import { UserPreferences, TopicTag } from "../shared/types";
import { getPreferences, setPreferences } from "../background/storage";
import { DEFAULT_PREFERENCES } from "../shared/constants";

const Options: React.FC = () => {
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [testingKey, setTestingKey] = useState<boolean>(false);
  const [testingBriefing, setTestingBriefing] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{ status: "idle" | "success" | "error"; message: string }>({
    status: "idle",
    message: ""
  });
  const [testingNewsKey, setTestingNewsKey] = useState<boolean>(false);
  const [newsTestResult, setNewsTestResult] = useState<{ status: "idle" | "success" | "error"; message: string }>({
    status: "idle",
    message: ""
  });
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  // Phase 4 State variables
  const [connectingGmail, setConnectingGmail] = useState<boolean>(false);
  const [sendingDigest, setSendingDigest] = useState<boolean>(false);
  const [generatingPreview, setGeneratingPreview] = useState<boolean>(false);
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
  const [modalHtml, setModalHtml] = useState<string>("");
  const [showGcpGuide, setShowGcpGuide] = useState<boolean>(false);
  const [isPreviewOnly, setIsPreviewOnly] = useState<boolean>(false);
  const [previewHtml, setPreviewHtml] = useState<string>("");

  // Check URL params for standalone preview display mode
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("preview") === "true") {
      setIsPreviewOnly(true);
      chrome.storage.local.get("previewHtml", (res) => {
        setPreviewHtml(res.previewHtml || "<div style='padding:40px; font-family:sans-serif; text-align:center; color:#64748b;'>No preview content found. Generate a preview in settings first.</div>");
      });
    }
  }, []);

  // Load preferences from storage
  useEffect(() => {
    async function load() {
      const loaded = await getPreferences();
      setPrefs(loaded);
      applyTheme(loaded.darkMode);
    }
    load();
  }, []);

  const applyTheme = (theme: "system" | "light" | "dark") => {
    const isDark =
      theme === "dark" ||
      (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefs) return;

    try {
      await setPreferences(prefs);
      applyTheme(prefs.darkMode);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to save settings", err);
    }
  };

  const testGeminiKey = async () => {
    if (!prefs?.geminiApiKey) {
      setTestResult({ status: "error", message: "Please enter an API Key first." });
      return;
    }

    setTestingKey(true);
    setTestResult({ status: "idle", message: "" });

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${prefs.geminiApiKey}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Respond with the word Ping" }] }]
        })
      });

      if (response.ok) {
        setTestResult({ status: "success", message: "Key verified successfully!" });
      } else {
        const errData = await response.json().catch(() => ({}));
        let errMsg = errData?.error?.message || `HTTP Error ${response.status}`;
        
        // If it's a model not found error, try to fetch the available models to help the user
        if (response.status === 404 || errMsg.includes("is not found")) {
          try {
            const modelsRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${prefs.geminiApiKey}`);
            if (modelsRes.ok) {
              const modelsData = await modelsRes.json();
              const availableModels = modelsData.models
                ?.filter((m: any) => m.supportedGenerationMethods?.includes("generateContent"))
                ?.map((m: any) => m.name.replace('models/', ''))
                .join(", ");
              if (availableModels) {
                errMsg += `\nAvailable models for your key: ${availableModels}`;
              }
            }
          } catch (e) {
            // ignore
          }
        }
        
        setTestResult({ status: "error", message: `Verification failed: ${errMsg}` });
      }
    } catch (err: any) {
      setTestResult({ status: "error", message: `Request failed: ${err.message || err}` });
    } finally {
      setTestingKey(false);
    }
  };

  const testNewsApiKey = async () => {
    if (!prefs?.newsApiKey) {
      setNewsTestResult({ status: "error", message: "Please enter an API Key first." });
      return;
    }

    setTestingNewsKey(true);
    setNewsTestResult({ status: "idle", message: "" });

    try {
      // Just do a simple lightweight search query to verify the key
      const response = await fetch(`https://newsapi.org/v2/everything?q=test&pageSize=1&apiKey=${prefs.newsApiKey}`);
      
      if (response.ok) {
        setNewsTestResult({ status: "success", message: "NewsAPI Key verified successfully!" });
      } else {
        const errData = await response.json().catch(() => ({}));
        const errMsg = errData?.message || `HTTP Error ${response.status}`;
        setNewsTestResult({ status: "error", message: `Verification failed: ${errMsg}` });
      }
    } catch (err: any) {
      setNewsTestResult({ status: "error", message: `Request failed: ${err.message || err}` });
    } finally {
      setTestingNewsKey(false);
    }
  };

  const handleWeightChange = (tag: TopicTag, value: number) => {
    if (!prefs) return;
    setPrefs({
      ...prefs,
      focusWeights: {
        ...prefs.focusWeights,
        [tag]: parseFloat(value.toFixed(2))
      }
    });
  };

  const resetWeights = () => {
    if (!prefs) return;
    setPrefs({
      ...prefs,
      focusWeights: { ...DEFAULT_PREFERENCES.focusWeights }
    });
  };

  const clearDatabaseCache = async () => {
    try {
      await new Promise<void>((resolve) => {
        chrome.storage.local.remove(["articles"], () => {
          resolve();
        });
      });
      alert("Article cache cleared! Open the popup to fetch fresh data.");
    } catch (err) {
      console.error("Failed to clear database cache", err);
    }
  };

  const testMorningBriefing = () => {
    setTestingBriefing(true);
    chrome.runtime.sendMessage({ action: "TEST_BRIEFING" }, (response) => {
      setTestingBriefing(false);
      if (response && response.success) {
        alert("Morning briefing notification dispatched! Please check your system notifications.");
      } else {
        alert("Failed to dispatch morning briefing: " + (response?.error || "No articles found in the past 24 hours to generate briefing. Try fetching articles in the popup first!"));
      }
    });
  };

  // Gmail connection oauth request
  const connectGmail = () => {
    setConnectingGmail(true);
    chrome.runtime.sendMessage({ action: "CONNECT_GMAIL" }, (response) => {
      setConnectingGmail(false);
      if (response && response.success) {
        setPrefs(prev => prev ? { ...prev, gmailConnected: true, connectedEmail: response.email || "" } : null);
        alert(`Successfully connected to Gmail account: ${response.email}`);
      } else {
        alert("Failed to connect Gmail: " + (response?.error || "Unknown authorization issue. Double check your OAuth client_id setup in manifest.json."));
      }
    });
  };

  // Gmail disconnection request
  const disconnectGmail = () => {
    if (!confirm("Are you sure you want to disconnect your Gmail account?")) return;
    chrome.runtime.sendMessage({ action: "DISCONNECT_GMAIL" }, (response) => {
      if (response && response.success) {
        setPrefs(prev => prev ? { ...prev, gmailConnected: false, connectedEmail: "" } : null);
        alert("Gmail account successfully disconnected.");
      } else {
        alert("Failed to disconnect Gmail: " + (response?.error || "Unknown error"));
      }
    });
  };

  // Send weekly digest immediately
  const sendDigestNow = () => {
    setSendingDigest(true);
    chrome.runtime.sendMessage({ action: "SEND_DIGEST_NOW" }, (response) => {
      setSendingDigest(false);
      if (response && response.success) {
        alert(`Weekly digest successfully emailed to: ${response.email}`);
      } else {
        alert("Failed to send digest: " + (response?.error || "Unknown error"));
      }
    });
  };

  // Generate HTML preview and display inline modal
  const generatePreview = () => {
    setGeneratingPreview(true);
    chrome.runtime.sendMessage({ action: "GENERATE_PREVIEW" }, (response) => {
      setGeneratingPreview(false);
      if (response && response.success) {
        setModalHtml(response.previewHtml || "");
        setShowPreviewModal(true);
      } else {
        alert("Failed to generate preview: " + (response?.error || "Unknown error"));
      }
    });
  };

  // Full-page standalone preview mode layout
  if (isPreviewOnly) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col transition-colors duration-200">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between shadow-md">
          <div>
            <h1 className="text-sm font-semibold font-display">Weekly Email Digest Preview</h1>
            <p className="text-[10px] text-slate-400">This simulates how the email will render in your inbox.</p>
          </div>
          <button
            onClick={() => window.close()}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-650 text-xs font-semibold rounded-lg transition"
          >
            Close Preview
          </button>
        </div>
        <div className="flex-1 flex justify-center p-6">
          <iframe
            title="Email Preview"
            srcDoc={previewHtml}
            className="w-full max-w-3xl border border-slate-200 dark:border-slate-800 rounded-xl shadow bg-white h-[80vh]"
          />
        </div>
      </div>
    );
  }

  if (!prefs) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="animate-spin text-indigo-500" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-4 transition-colors duration-200">
      <div className="max-w-2xl mx-auto">
        {/* Title */}
        <div className="flex items-center gap-2.5 mb-8">
          <Sparkles className="text-indigo-500" size={28} />
          <h1 className="text-2xl font-bold font-display text-slate-800 dark:text-slate-100">
            AI Digest Preferences
          </h1>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Card: API Integration */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">
            <h2 className="text-md font-semibold font-display text-slate-800 dark:text-slate-100 mb-4">
              API Integration
            </h2>
            
            <div className="space-y-4">
              {/* Gemini Key */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Gemini API Key
                </label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={prefs.geminiApiKey}
                    onChange={(e) => setPrefs({ ...prefs, geminiApiKey: e.target.value })}
                    placeholder="AIza..."
                    className="flex-1 px-3.5 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-950/50 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  />
                  <button type="button" onClick={testGeminiKey} disabled={testingKey} className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-850 active:bg-slate-100/50 transition duration-150 flex items-center gap-1.5 disabled:opacity-50">
                  {testingKey && <Loader2 size={14} className="animate-spin text-slate-500" />}
                  Test Key (v2)
                </button>
                </div>
                {testResult.status === "success" && (
                  <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle size={14} /> {testResult.message}
                  </p>
                )}
                {testResult.status === "error" && (
                  <p className="mt-2 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <XCircle size={14} /> {testResult.message}
                  </p>
                )}
              </div>

              {/* NewsAPI Key */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  NewsAPI Key
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={prefs.newsApiKey}
                    onChange={(e) => setPrefs({ ...prefs, newsApiKey: e.target.value })}
                    placeholder="Enter your newsapi.org key"
                    className="flex-1 px-3.5 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-950/50 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  />
                  <button type="button" onClick={testNewsApiKey} disabled={testingNewsKey} className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-850 active:bg-slate-100/50 transition duration-150 flex items-center gap-1.5 disabled:opacity-50">
                    {testingNewsKey && <Loader2 size={14} className="animate-spin text-slate-500" />}
                    Test Key
                  </button>
                </div>
                {newsTestResult.status === "success" && (
                  <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle size={14} /> {newsTestResult.message}
                  </p>
                )}
                {newsTestResult.status === "error" && (
                  <p className="mt-2 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <XCircle size={14} /> {newsTestResult.message}
                  </p>
                )}
                <p className="mt-1.5 text-[10px] text-slate-400 dark:text-slate-500">
                  Required to fetch general AI news. Get a free key at <a href="https://newsapi.org/" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">newsapi.org</a>.
                </p>
              </div>
            </div>
          </div>

          {/* Card: News Filters & Interface */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">
            <h2 className="text-md font-semibold font-display text-slate-800 dark:text-slate-100 mb-4">
              Filters & Interface
            </h2>

            <div className="space-y-4">
              {/* Skip Opinion pieces */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Skip Opinion Pieces
                  </span>
                  <span className="block text-[10px] text-slate-400 dark:text-slate-555">
                    Filter out essays, editorials, and personal opinions from the feed.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.skipOpinionPieces}
                  onChange={(e) => setPrefs({ ...prefs, skipOpinionPieces: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 border-slate-350 dark:border-slate-700 rounded focus:ring-indigo-500 dark:bg-slate-950 outline-none cursor-pointer"
                />
              </div>

              <hr className="border-slate-100 dark:border-slate-800/60" />

              {/* Dark Mode */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Interface Theme
                  </span>
                  <span className="block text-[10px] text-slate-400 dark:text-slate-555">
                    Select a theme configuration.
                  </span>
                </div>
                <select
                  value={prefs.darkMode}
                  onChange={(e) => setPrefs({ ...prefs, darkMode: e.target.value as any })}
                  className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 text-xs rounded-xl focus:border-indigo-500 outline-none cursor-pointer"
                >
                  <option value="system">System Default</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </div>
            </div>
          </div>

          {/* Card: Morning Briefing */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">
            <h2 className="text-md font-semibold font-display text-slate-800 dark:text-slate-100 mb-4">
              Morning Briefing
            </h2>

            <div className="space-y-4">
              {/* Briefing Time */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Daily Briefing Time
                  </span>
                  <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                    Specify the local time to receive your daily morning briefing notification.
                  </span>
                </div>
                <input
                  type="time"
                  value={prefs.briefingTime}
                  onChange={(e) => setPrefs({ ...prefs, briefingTime: e.target.value })}
                  className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 text-xs rounded-xl focus:border-indigo-500 outline-none cursor-pointer"
                />
              </div>

              <hr className="border-slate-100 dark:border-slate-800/60" />

              {/* Test Morning Briefing */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Test Briefing Notification
                  </span>
                  <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                    Triggers a briefing using your top 3 articles from the last 24 hours.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={testMorningBriefing}
                  disabled={testingBriefing}
                  className="px-3.5 py-1.5 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-850 active:bg-slate-100/50 transition duration-150 flex items-center gap-1.5 disabled:opacity-50"
                >
                  {testingBriefing && <Loader2 size={12} className="animate-spin text-slate-500" />}
                  Test Briefing
                </button>
              </div>
            </div>
          </div>

          {/* Card: Gmail Integration & Weekly Digest */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">
            <h2 className="text-md font-semibold font-display text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
              <Mail className="text-indigo-500" size={18} />
              Gmail Connection & Weekly Digest
            </h2>

            <div className="space-y-4">
              {/* Gmail Connection Status */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Gmail Connection
                  </span>
                  <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                    {prefs.gmailConnected && prefs.connectedEmail
                      ? `Connected as ${prefs.connectedEmail}`
                      : "Connect your Google account to email digests directly to yourself."}
                  </span>
                </div>
                <div>
                  {prefs.gmailConnected ? (
                    <button
                      type="button"
                      onClick={disconnectGmail}
                      className="px-3.5 py-1.5 border border-rose-200 dark:border-rose-950/40 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-450 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition duration-150"
                    >
                      Disconnect Account
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={connectGmail}
                      disabled={connectingGmail}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-850 text-white rounded-xl text-xs font-medium transition duration-150 flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {connectingGmail && <Loader2 size={12} className="animate-spin" />}
                      Connect Gmail
                    </button>
                  )}
                </div>
              </div>

              <hr className="border-slate-100 dark:border-slate-800/60" />

              {/* Weekly Digest Configuration */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Enable Weekly Digest
                  </span>
                  <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                    Receive a summary of the top 10 articles, bookmarks, and trends every week.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.weeklyDigestEnabled}
                  onChange={(e) => setPrefs({ ...prefs, weeklyDigestEnabled: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 border-slate-350 dark:border-slate-700 rounded focus:ring-indigo-500 dark:bg-slate-950 outline-none cursor-pointer"
                />
              </div>

              {prefs.weeklyDigestEnabled && (
                <>
                  <hr className="border-slate-100 dark:border-slate-800/60" />
                  
                  {/* Schedule Preferences */}
                  <div className="grid grid-cols-2 gap-4 py-1">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                        Dispatch Day
                      </label>
                      <select
                        value={prefs.weeklyDigestDay}
                        onChange={(e) => setPrefs({ ...prefs, weeklyDigestDay: e.target.value })}
                        className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 text-xs rounded-xl focus:border-indigo-500 outline-none cursor-pointer"
                      >
                        {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                        Dispatch Time (Local)
                      </label>
                      <input
                        type="time"
                        value={prefs.weeklyDigestTime}
                        onChange={(e) => setPrefs({ ...prefs, weeklyDigestTime: e.target.value })}
                        className="w-full px-3 py-1.5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 text-xs rounded-xl focus:border-indigo-500 outline-none cursor-pointer"
                      />
                    </div>
                  </div>
                </>
              )}

              <hr className="border-slate-100 dark:border-slate-800/60" />

              {/* Actions Section */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Weekly Digest Actions
                  </span>
                  <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                    Preview the newsletter layout or email it immediately to your inbox.
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={generatePreview}
                    disabled={generatingPreview}
                    className="px-3.5 py-1.5 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-850 active:bg-slate-100/50 transition duration-150 flex items-center gap-1 disabled:opacity-50"
                  >
                    {generatingPreview ? <Loader2 size={12} className="animate-spin" /> : <Eye size={12} />}
                    Preview Layout
                  </button>
                  <button
                    type="button"
                    onClick={sendDigestNow}
                    disabled={sendingDigest || !prefs.gmailConnected}
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-850 text-white rounded-xl text-xs font-medium transition duration-150 flex items-center gap-1 disabled:opacity-50"
                  >
                    {sendingDigest ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                    Send Now
                  </button>
                </div>
              </div>

              {/* GCP Credentials Guide Accordion */}
              <div className="mt-4 border border-indigo-100/80 dark:border-indigo-950/40 rounded-xl overflow-hidden bg-indigo-50/20 dark:bg-indigo-950/10">
                <button
                  type="button"
                  onClick={() => setShowGcpGuide(!showGcpGuide)}
                  className="w-full px-4 py-2.5 flex items-center justify-between text-left text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20 transition"
                >
                  <span className="flex items-center gap-1.5">
                    <HelpCircle size={14} />
                    Google Cloud Consent & Credentials Configuration
                  </span>
                  <span className="text-[10px] font-semibold">{showGcpGuide ? "Hide Guide" : "Show Guide"}</span>
                </button>
                {showGcpGuide && (
                  <div className="px-4 pb-4 pt-1.5 border-t border-indigo-150/40 dark:border-indigo-950/30 text-[10px] text-slate-650 dark:text-slate-400 space-y-2 leading-relaxed">
                    <p className="font-semibold text-slate-800 dark:text-slate-300">Detailed setup required for Google Sign-In & Gmail dispatch:</p>
                    <ol className="list-decimal list-inside space-y-1">
                      <li>Go to the <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline inline-flex items-center gap-0.5">Google Cloud Console <ExternalLink size={8} /></a>.</li>
                      <li>Create a new GCP Project, and go to the <b>OAuth Consent Screen</b>.</li>
                      <li>Configure the screen, register your Gmail address as a test user, and add scope <code>https://www.googleapis.com/auth/gmail.send</code> and <code>email</code>.</li>
                      <li>Go to <b>Credentials &gt; Create Credentials &gt; OAuth client ID</b>. Select <b>Chrome app</b> as the type.</li>
                      <li>For the Application ID, enter this extension's unique ID (visible in <code>chrome://extensions</code>).</li>
                      <li>Copy the generated Client ID and paste it into the <code>oauth2.client_id</code> field in <code>src/manifest.json</code>.</li>
                      <li>Reload the extension in Google Chrome to apply the changes.</li>
                    </ol>
                    <p className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-400 p-2 rounded border border-amber-100 dark:border-amber-950/40 mt-1">
                      <Lock size={12} className="flex-shrink-0" />
                      Manifest configuration is required before connecting Gmail. See <code>credentials_setup.md</code> for more details.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Card: Focus Weights */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-md font-semibold font-display text-slate-800 dark:text-slate-100">
                Your Focus Weights
              </h2>
              <button
                type="button"
                onClick={resetWeights}
                className="text-[10px] font-semibold text-indigo-500 hover:text-indigo-600 hover:underline flex items-center gap-1"
              >
                <RefreshCw size={10} /> Reset Defaults
              </button>
            </div>

            <p className="text-[10px] text-slate-400 dark:text-slate-500 mb-5 leading-normal">
              Adjust the weight of each category. Higher weights boost article rankings. Click history and bookmarking will implicitly increase these values (up to 2.0).
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              {(Object.keys(prefs.focusWeights) as TopicTag[]).map((tag) => (
                <div key={tag} className="space-y-1.5 py-1">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold capitalize text-slate-700 dark:text-slate-300">
                      {tag}
                    </span>
                    <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-1.5 py-0.5 rounded">
                      {prefs.focusWeights[tag].toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="2.0"
                    step="0.05"
                    value={prefs.focusWeights[tag]}
                    onChange={(e) => handleWeightChange(tag, parseFloat(e.target.value))}
                    className="w-full h-1 bg-slate-250 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={clearDatabaseCache}
              className="px-4 py-2 border border-rose-200 dark:border-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 font-medium text-xs rounded-xl transition duration-150 flex items-center gap-1.5"
            >
              Clear Article Cache
            </button>
            <div className="flex items-center gap-3">
              {saveSuccess && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle size={14} /> Preferences Saved!
                </span>
              )}
              <button
                type="submit"
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-850 text-white font-medium text-xs rounded-xl shadow-sm hover:shadow transition duration-150 flex items-center gap-1.5"
              >
                <Save size={14} /> Save Preferences
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Preview Modal Overlay */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-4xl h-[85vh] rounded-2xl shadow-xl flex flex-col border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-b border-slate-150 dark:border-slate-800/80 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold font-display text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Eye size={16} className="text-indigo-500" />
                  Weekly Digest Newsletter Preview
                </h3>
                <p className="text-[10px] text-slate-400 dark:text-slate-500">HTML generated via Gemini based on past 7 days of data.</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.open(chrome.runtime.getURL("options/index.html?preview=true"), "_blank")}
                  className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 font-medium text-xs rounded-xl transition flex items-center gap-1"
                >
                  <ExternalLink size={12} />
                  Open in New Tab
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-850 active:bg-slate-100/50 transition duration-150"
                >
                  Close
                </button>
              </div>
            </div>
            {/* Modal Body */}
            <div className="flex-1 p-6 bg-slate-100 dark:bg-slate-950/40">
              <iframe
                title="Email Preview inline"
                srcDoc={modalHtml}
                className="w-full h-full border border-slate-200 dark:border-slate-800/80 rounded-xl bg-white shadow-inner"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Options;
