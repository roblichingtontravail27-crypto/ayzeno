"use client";

import { useState } from "react";
import { MessageCircle, X, Send } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <div className="fixed bottom-6 right-6 z-50">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.9 }}
              className="mb-4 w-80 md:w-96 bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl shadow-2xl overflow-hidden origin-bottom-right"
            >
              <div className="bg-gradient-to-r from-purple-600 to-cyan-500 p-4 flex justify-between items-center">
                <div>
                  <h3 className="text-white font-bold text-sm">Assistant AYZENO</h3>
                  <p className="text-white/80 text-[10px]">En ligne • Réponse immédiate</p>
                </div>
                <button onClick={() => setIsOpen(false)} className="text-white/80 hover:text-white">
                  <X size={18} />
                </button>
              </div>
              
              <div className="h-80 p-4 overflow-y-auto bg-gray-50 dark:bg-black/20 space-y-3">
                <div className="flex gap-2">
                  <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center text-white text-xs font-bold">AI</div>
                  <div className="bg-white dark:bg-white/5 p-3 rounded-2xl rounded-tl-none text-xs shadow-sm max-w-[80%]">
                    Bonjour ! 👋 Je peux vous aider à recharger votre compte ou acheter une carte cadeau.
                  </div>
                </div>
              </div>

              <div className="p-3 border-t border-gray-100 dark:border-white/5 bg-white dark:bg-[#111] flex gap-2">
                <input 
                  type="text" 
                  placeholder="Écrivez votre message..." 
                  className="flex-1 bg-gray-100 dark:bg-white/5 border-none rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-purple-500"
                />
                <button className="p-2 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-colors">
                  <Send size={16} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setIsOpen(!isOpen)}
          className={`w-14 h-14 rounded-full shadow-lg flex items-center justify-center text-white transition-colors ${
            isOpen ? "bg-red-500 hover:bg-red-600" : "bg-gradient-to-r from-purple-600 to-cyan-500"
          }`}
        >
          {isOpen ? <X size={24} /> : <MessageCircle size={24} />}
        </motion.button>
      </div>
    </>
  );
}