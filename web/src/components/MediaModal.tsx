"use client";

import { motion } from "framer-motion";
import { X, Download, Maximize2, Play } from "lucide-react";
import { CloudFile } from "@/lib/telegram";

export default function MediaModal({
    file,
    url,
    onClose
}: {
    file: CloudFile;
    url: string;
    onClose: () => void
}) {
    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 md:p-10"
            onClick={onClose}
        >
            <button
                onClick={onClose}
                className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-all text-white"
            >
                <X className="w-6 h-6" />
            </button>

            <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="relative max-w-5xl w-full h-full flex flex-col items-center justify-center gap-6"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="relative w-full flex-1 flex items-center justify-center overflow-hidden rounded-3xl bg-black">
                    {file.type === 'video' ? (
                        <video
                            src={url}
                            autoPlay
                            controls
                            className="max-w-full max-h-full"
                        />
                    ) : (
                        <img
                            src={url}
                            alt={file.fileName}
                            className="max-w-full max-h-full object-contain"
                        />
                    )}
                </div>

                <div className="w-full glass p-6 rounded-3xl flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-bold text-white mb-1">{file.fileName}</h3>
                        <p className="text-sm text-white/60">
                            {(file.size ? (file.size / (1024 * 1024)).toFixed(2) : 0)} MB • {file.mimeType}
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <a
                            href={url}
                            download={file.fileName}
                            className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-5 py-2.5 rounded-xl font-semibold transition-all"
                        >
                            <Download className="w-5 h-5" />
                            <span>Download</span>
                        </a>
                    </div>
                </div>
            </motion.div>
        </motion.div>
    );
}
