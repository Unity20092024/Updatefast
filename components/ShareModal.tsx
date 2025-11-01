/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
// FIX: Import `Variants` type to correctly type the animation variants object.
import { AnimatePresence, motion, Variants } from 'framer-motion';
import { X, Share2, Download, Link as LinkIcon } from 'lucide-react';
import PolaroidCard from './PolaroidCard';
import { downloadImage } from '../lib/imageUtils';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  decade: string;
  imageId: string;
  onShare: (imageUrl: string, decade: string) => Promise<void>;
  onCopyLink: (id: string) => void;
}

const ShareModal: React.FC<ShareModalProps> = ({ 
    isOpen, onClose, imageUrl, decade, imageId, onShare, onCopyLink 
}) => {

  const handleDownload = () => {
    downloadImage(imageUrl, `yearbook-photo-${decade}.jpg`);
  };

  const backdropVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
  };

  // FIX: Explicitly type the variants object with `Variants` to fix type inference issues.
  const modalVariants: Variants = {
    hidden: { opacity: 0, scale: 0.9, y: 20 },
    visible: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', damping: 25, stiffness: 300 } },
    exit: { opacity: 0, scale: 0.9, y: 20 },
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="backdrop"
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          aria-modal="true"
          role="dialog"
        >
          <motion.div
            key="modal"
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl w-full max-w-xs relative text-white"
          >
            <button onClick={onClose} className="absolute top-3 right-3 text-neutral-500 hover:text-white transition-colors z-10" aria-label="Close">
              <X size={20} />
            </button>
            
            <div className="p-4 pt-8">
              <PolaroidCard imageUrl={imageUrl} caption={decade} />

              <div className="flex flex-col gap-3 mt-6">
                 <button onClick={() => onShare(imageUrl, decade)} className="flex items-center gap-3 w-full text-left p-3 rounded-md bg-neutral-800/50 hover:bg-neutral-800 transition-colors font-medium">
                    <Share2 size={20} className="text-yellow-400"/>
                    <span>Share Photo</span>
                 </button>
                 <button onClick={handleDownload} className="flex items-center gap-3 w-full text-left p-3 rounded-md bg-neutral-800/50 hover:bg-neutral-800 transition-colors font-medium">
                    <Download size={20} className="text-yellow-400"/>
                    <span>Download</span>
                 </button>
                 <button onClick={() => onCopyLink(imageId)} className="flex items-center gap-3 w-full text-left p-3 rounded-md bg-neutral-800/50 hover:bg-neutral-800 transition-colors font-medium">
                    <LinkIcon size={20} className="text-yellow-400"/>
                    <span>Copy Link</span>
                 </button>
              </div>

              <p className="text-xs text-neutral-500 mt-4 text-center px-2">
                'Copy Link' creates a special link that only works in this browser.
              </p>
            </div>

          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ShareModal;