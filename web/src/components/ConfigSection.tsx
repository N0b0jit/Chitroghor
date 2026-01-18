"use client";

import { useState, useEffect } from "react";
import { TelegramService, TelegramConfig } from "@/lib/telegram";
import { Shield, Send, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { motion } from "framer-motion";

export default function ConfigSection({ onConfigured }: { onConfigured: () => void }) {
    const [config, setConfig] = useState<TelegramConfig>({ botToken: "", chatId: "" });
    const [status, setStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
    const [error, setError] = useState("");

    useEffect(() => {
        const saved = TelegramService.getConfig();
        if (saved) setConfig(saved);
    }, []);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!config.botToken || !config.chatId) return;

        setStatus('testing');
        setError("");

        const isValid = await TelegramService.validate(config.botToken, config.chatId);

        if (isValid) {
            TelegramService.setConfig(config);
            setStatus('success');
            setTimeout(() => {
                onConfigured();
            }, 1000);
        } else {
            setStatus('error');
            setError("Invalid Bot Token or Chat ID. Please check and try again.");
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-md mx-auto mt-20 p-8 glass rounded-3xl"
        >
            <div className="flex flex-col items-center text-center mb-8">
                <div className="w-16 h-16 bg-primary/20 rounded-2xl flex items-center justify-center mb-4">
                    <Shield className="w-8 h-8 text-primary" />
                </div>
                <h1 className="text-2xl font-bold">Configure CloudGallery</h1>
                <p className="text-foreground/60 mt-2">Connect your Telegram Bot to start uploading photos and videos securely.</p>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
                <div>
                    <label className="text-sm font-medium mb-1.5 block px-1">Bot Token</label>
                    <input
                        type="password"
                        value={config.botToken}
                        onChange={(e) => setConfig({ ...config, botToken: e.target.value })}
                        placeholder="123456789:ABCDefGhI..."
                        className="w-full bg-background border border-border rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                        required
                    />
                </div>

                <div>
                    <label className="text-sm font-medium mb-1.5 block px-1">Chat ID</label>
                    <input
                        type="text"
                        value={config.chatId}
                        onChange={(e) => setConfig({ ...config, chatId: e.target.value })}
                        placeholder="-100123456789"
                        className="w-full bg-background border border-border rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                        required
                    />
                </div>

                {error && (
                    <div className="flex items-center gap-2 text-red-500 bg-red-500/10 p-3 rounded-lg text-sm">
                        <AlertCircle className="w-4 h-4" />
                        <span>{error}</span>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={status === 'testing'}
                    className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-70"
                >
                    {status === 'testing' ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : status === 'success' ? (
                        <CheckCircle2 className="w-5 h-5" />
                    ) : (
                        <Send className="w-5 h-5" />
                    )}
                    {status === 'testing' ? 'Validating...' : status === 'success' ? 'Connected' : 'Save & Connect'}
                </button>
            </form>

            <div className="mt-8 pt-6 border-t border-border text-center">
                <p className="text-xs text-foreground/40 italic">
                    100% Private. Your credentials are saved locally in your browser.
                </p>
            </div>
        </motion.div>
    );
}
