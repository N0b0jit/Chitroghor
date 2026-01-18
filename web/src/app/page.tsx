"use client";

import { useState, useEffect } from "react";
import { TelegramService, CloudFile } from "@/lib/telegram";
import ConfigSection from "@/components/ConfigSection";
import Uploader from "@/components/Uploader";
import MediaModal from "@/components/MediaModal";
import {
  Cloud,
  Settings as SettingsIcon,
  Plus,
  Image as ImageIcon,
  LayoutGrid,
  RefreshCw,
  LogOut,
  ExternalLink,
  Info,
  Database,
  Trash2,
  Play,
  Video
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import dayjs from "dayjs";

export default function Home() {
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null);
  const [files, setFiles] = useState<CloudFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [showUploader, setShowUploader] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{ file: CloudFile, url: string } | null>(null);

  useEffect(() => {
    const config = TelegramService.getConfig();
    setIsConfigured(!!config);
    if (config) {
      loadFiles();
    }
  }, []);

  const loadFiles = async () => {
    setLoading(true);
    // Combine Telegram updates with local cache
    const cloudFiles = await TelegramService.getCloudFiles();
    const cachedFiles = TelegramService.getLocalCache();

    // De-duplicate by ID
    const combined = [...cloudFiles];
    cachedFiles.forEach(file => {
      if (!combined.some(f => f.id === file.id)) {
        combined.push(file);
      }
    });

    setFiles(combined.sort((a, b) => b.date - a.date));
    setLoading(false);
  };

  const logout = () => {
    localStorage.removeItem('cg_bot_token');
    localStorage.removeItem('cg_chat_id');
    localStorage.removeItem('cg_local_cache');
    setIsConfigured(false);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      const updatedFiles = await TelegramService.importDatabase(file);
      setFiles(updatedFiles);
      alert(`Successfully imported ${updatedFiles.length} items from your Android backup!`);
    } catch (err) {
      alert("Failed to import database. Please ensure it's a valid JSON export from the CloudGallery Android app.");
    }
    setLoading(false);
  };

  const clearCache = () => {
    if (confirm("This will clear your imported history. New uploads won't be affected. Continue?")) {
      localStorage.removeItem('cg_local_cache');
      loadFiles();
    }
  };

  if (isConfigured === null) return null;

  if (!isConfigured) {
    return <ConfigSection onConfigured={() => setIsConfigured(true)} />;
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      {/* Header */}
      <header className="flex justify-between items-center mb-10">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-primary flex items-center justify-center rounded-2xl shadow-lg shadow-primary/20">
            <Cloud className="w-7 h-7 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold">CloudGallery</h1>
            <p className="text-xs text-foreground/60 font-medium uppercase tracking-widest leading-none mt-1">Unlimited Web</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowUploader(!showUploader)}
            className="flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-semibold transition-all shadow-lg shadow-primary/20"
          >
            <Plus className="w-5 h-5" />
            <span>Upload</span>
          </button>

          <label className="p-2.5 hover:bg-card rounded-xl border border-border transition-all cursor-pointer group" title="Import Android History">
            <Database className="w-5 h-5 group-hover:text-primary transition-colors" />
            <input type="file" accept=".json" onChange={handleImport} className="hidden" />
          </label>

          <button
            onClick={clearCache}
            className="p-2.5 hover:bg-card rounded-xl border border-border transition-all group"
            title="Clear Imported History"
          >
            <Trash2 className="w-5 h-5 group-hover:text-red-500 transition-colors" />
          </button>

          <div className="h-10 w-px bg-border mx-2" />

          <button
            onClick={loadFiles}
            className="p-2.5 hover:bg-card rounded-xl border border-border transition-all"
            title="Refresh"
          >
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={logout}
            className="p-2.5 hover:bg-red-500/10 hover:border-red-500/20 rounded-xl border border-border transition-all text-red-500"
            title="Log out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="space-y-8">
        <AnimatePresence>
          {showUploader && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mb-8"
            >
              <Uploader onComplete={loadFiles} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Gallery Controls */}
        <div className="flex justify-between items-end border-b border-border pb-4">
          <div className="flex gap-6">
            <button className="text-sm font-semibold border-b-2 border-primary pb-4 -mb-4 transition-all">All Files</button>
            <button className="text-sm font-semibold text-foreground/40 hover:text-foreground pb-4 -mb-4 transition-all">Photos</button>
            <button className="text-sm font-semibold text-foreground/40 hover:text-foreground pb-4 -mb-4 transition-all">Videos</button>
          </div>
          <div className="flex items-center gap-4 text-xs text-foreground/40 font-medium">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-green-500" />
              Connected to Bot
            </div>
            <span>{files.length} items found</span>
          </div>
        </div>

        {/* Empty State */}
        {files.length === 0 && !loading && (
          <div className="py-32 flex flex-col items-center justify-center text-center glass rounded-3xl border border-dashed border-border">
            <div className="w-20 h-20 bg-card rounded-3xl flex items-center justify-center mb-6">
              <LayoutGrid className="w-10 h-10 text-foreground/20" />
            </div>
            <h2 className="text-xl font-semibold">No files in cloud yet</h2>
            <p className="text-foreground/60 max-w-xs mt-2">
              Start by uploading photos or videos. They will appear here once they are synced with your Telegram bot.
            </p>
            <button
              onClick={() => setShowUploader(true)}
              className="mt-6 text-primary font-semibold hover:underline"
            >
              Upload your first file
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading && files.length === 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => (
              <div key={i} className="aspect-square rounded-2xl bg-card animate-pulse border border-border" />
            ))}
          </div>
        )}

        {/* File Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {files.map((file) => (
            <FileCard key={file.id} file={file} onClick={(f, url) => setSelectedFile({ file: f, url })} />
          ))}
        </div>

        <AnimatePresence>
          {selectedFile && (
            <MediaModal
              file={selectedFile.file}
              url={selectedFile.url}
              onClose={() => setSelectedFile(null)}
            />
          )}
        </AnimatePresence>

        {/* Info Box */}
        <div className="bg-primary/5 border border-primary/10 rounded-2xl p-6 flex gap-4">
          <Info className="w-6 h-6 text-primary shrink-0" />
          <div className="text-sm leading-relaxed text-foreground/70">
            <p className="font-semibold text-foreground mb-1">How CloudGallery Web works</p>
            This web version interacts directly with the Telegram Bot API. Due to Telegram's privacy rules, your bot can only "see" files uploaded via this web app or the Android app in the last 24 hours. For full historical backup, use the <b>Android App</b> to sync your history.
          </div>
        </div>
      </main>

      <footer className="mt-20 pt-10 border-t border-border flex justify-between items-center text-xs text-foreground/40 font-medium">
        <p>© 2026 Chitralaya CloudGallery Project</p>
        <div className="flex gap-4 uppercase tracking-tighter">
          <a href="#" className="hover:text-primary transition-all">Docs</a>
          <a href="#" className="hover:text-primary transition-all">Telegram</a>
          <a href="#" className="hover:text-primary transition-all">GitHub</a>
        </div>
      </footer>
    </div>
  );
}

function FileCard({ file, onClick }: { file: CloudFile, onClick: (file: CloudFile, url: string) => void }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    // Only fetch URL when needed or on load
    const fetchUrl = async () => {
      try {
        const fileUrl = await TelegramService.getFileUrl(file.id);
        setUrl(fileUrl);
      } catch (err) {
        console.error("Failed to get file URL", err);
      }
    };
    fetchUrl();
  }, [file.id]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      onClick={() => url && onClick(file, url)}
      className="group relative aspect-square rounded-2xl overflow-hidden bg-card border border-border hover:border-primary/50 transition-all cursor-pointer shadow-sm hover:shadow-xl hover:shadow-primary/5"
    >
      {url ? (
        file.type === 'photo' ? (
          <img src={url} alt={file.fileName} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-purple-500/10 gap-3">
            <div className="w-12 h-12 bg-purple-500/20 rounded-full flex items-center justify-center shadow-lg shadow-purple-500/20">
              <Play className="w-6 h-6 text-purple-500 fill-purple-500/20 translate-x-0.5" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-purple-500">Video</span>

            {/* Duration Badge */}
            <div className="absolute top-3 right-3 px-2 py-1 bg-black/60 backdrop-blur-md rounded-lg text-[10px] font-bold text-white flex items-center gap-1 border border-white/10">
              <Video className="w-3 h-3" />
              {Math.floor((file.date % 60000) / 1000)}s
            </div>
          </div>
        )
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-background/50">
          <ImageIcon className="w-8 h-8 text-foreground/10" />
        </div>
      )}

      {/* Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-4 flex flex-col justify-end">
        <p className="text-white text-xs font-medium truncate mb-1">{file.fileName}</p>
        <div className="flex justify-between items-center">
          <p className="text-[10px] text-white/60">{dayjs(file.date).format('MMM D, YYYY')}</p>
          <a
            href={url || '#'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="w-6 h-6 bg-white/20 hover:bg-white/40 rounded flex items-center justify-center backdrop-blur-md transition-all"
          >
            <ExternalLink className="w-3 h-3 text-white" />
          </a>
        </div>
      </div>
    </motion.div>
  );
}
