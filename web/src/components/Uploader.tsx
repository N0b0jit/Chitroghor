"use client";

import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, X, FileText, Image as ImageIcon, Video, Loader2, CheckCircle2 } from "lucide-react";
import { TelegramService } from "@/lib/telegram";
import { motion, AnimatePresence } from "framer-motion";

export default function Uploader({ onComplete }: { onComplete: () => void }) {
    const [files, setFiles] = useState<{ file: File; progress: number; status: 'idle' | 'uploading' | 'success' | 'error' }[]>([]);

    const onDrop = useCallback((acceptedFiles: File[]) => {
        const newFiles = acceptedFiles.map(file => ({
            file,
            progress: 0,
            status: 'uploading' as const
        }));

        setFiles(prev => [...newFiles, ...prev]);

        newFiles.forEach(async (item) => {
            try {
                await TelegramService.uploadFile(item.file, (progress) => {
                    setFiles(current =>
                        current.map(f => f.file === item.file ? { ...f, progress } : f)
                    );
                });

                setFiles(current =>
                    current.map(f => f.file === item.file ? { ...f, status: 'success' } : f)
                );

                // Refresh gallery after a small delay
                setTimeout(onComplete, 1000);
            } catch (error) {
                console.error('Upload failed', error);
                setFiles(current =>
                    current.map(f => f.file === item.file ? { ...f, status: 'error' } : f)
                );
            }
        });
    }, [onComplete]);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'image/*': [],
            'video/*': []
        }
    });

    const removeFile = (file: File) => {
        setFiles(prev => prev.filter(f => f.file !== file));
    };

    return (
        <div className="space-y-6">
            <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-3xl p-10 text-center transition-all cursor-pointer
          ${isDragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 bg-card/50'}
        `}
            >
                <input {...getInputProps()} />
                <div className="flex flex-col items-center">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                        <Upload className={`w-8 h-8 ${isDragActive ? 'text-primary' : 'text-foreground/40'}`} />
                    </div>
                    <h3 className="text-xl font-semibold">Drop your photos & videos</h3>
                    <p className="text-foreground/60 mt-2">Unlimited backup directly to your Telegram</p>
                    <div className="mt-4 flex gap-2">
                        <span className="px-3 py-1 bg-background border border-border rounded-full text-xs">JPG / PNG</span>
                        <span className="px-3 py-1 bg-background border border-border rounded-full text-xs">MP4 / MOV</span>
                        <span className="px-3 py-1 bg-background border border-border rounded-full text-xs">Up to 2GB</span>
                    </div>
                </div>
            </div>

            <AnimatePresence>
                {files.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="space-y-3"
                    >
                        <div className="flex justify-between items-center px-2">
                            <h4 className="text-sm font-semibold text-foreground/60 uppercase tracking-wider">Upload Activity</h4>
                            <button onClick={() => setFiles([])} className="text-xs text-primary hover:underline">Clear all</button>
                        </div>

                        <div className="max-h-60 overflow-y-auto pr-2 space-y-2">
                            {files.map((item, idx) => (
                                <motion.div
                                    layout
                                    key={item.file.name + idx}
                                    className="bg-card glass p-4 rounded-2xl border border-border flex items-center gap-4"
                                >
                                    <div className="w-10 h-10 bg-background rounded-lg flex items-center justify-center shrink-0">
                                        {item.file.type.startsWith('image/') ? (
                                            <ImageIcon className="w-5 h-5 text-blue-500" />
                                        ) : (
                                            <Video className="w-5 h-5 text-purple-500" />
                                        )}
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between mb-1">
                                            <span className="text-sm font-medium truncate pr-4">{item.file.name}</span>
                                            <span className="text-xs text-foreground/40">{item.progress}%</span>
                                        </div>
                                        <div className="w-full bg-background rounded-full h-1.5 overflow-hidden">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${item.progress}%` }}
                                                className={`h-full rounded-full transition-all ${item.status === 'error' ? 'bg-red-500' :
                                                        item.status === 'success' ? 'bg-green-500' : 'bg-primary'
                                                    }`}
                                            />
                                        </div>
                                    </div>

                                    <div className="shrink-0">
                                        {item.status === 'uploading' ? (
                                            <Loader2 className="w-5 h-5 animate-spin text-primary" />
                                        ) : item.status === 'success' ? (
                                            <CheckCircle2 className="w-5 h-5 text-green-500" />
                                        ) : (
                                            <button onClick={() => removeFile(item.file)}>
                                                <X className="w-5 h-5 text-foreground/40 hover:text-foreground" />
                                            </button>
                                        )}
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
