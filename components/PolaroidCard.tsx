/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import { motion } from 'framer-motion';
import { Loader2, Share2, Download } from 'lucide-react';
import { DraggableCardBody, DraggableCardContainer } from './ui/draggable-card';

interface PolaroidCardProps {
  imageUrl: string;
  caption?: string;
  altText?: string;
  isLoading?: boolean;
  className?: string;
  onShare?: () => void;
  onDownload?: () => void;
}

const PolaroidCard: React.FC<PolaroidCardProps> = ({
  imageUrl,
  caption,
  altText = "Generated image",
  isLoading = false,
  className = '',
  onShare,
  onDownload
}) => {
  return (
    <DraggableCardContainer>
      <DraggableCardBody 
        className={className}
      >
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-white p-2 sm:p-4 rounded-sm shadow-inner [transform-style:preserve-3d]">
          {/* Main image container */}
          <div className="relative w-full aspect-square bg-neutral-200 border border-neutral-300 shadow-md group">
            {isLoading ? (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                <Loader2 className="h-12 w-12 text-yellow-400 animate-spin" />
              </div>
            ) : (
              <>
                <motion.img
                  src={imageUrl}
                  alt={altText}
                  className="w-full h-full object-cover"
                  style={{ transform: 'translateZ(20px)' }}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
                {(onShare || onDownload) && (
                  <div
                    className="absolute top-1.5 right-1.5 z-20 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    style={{ transform: 'translateZ(30px)' }}
                  >
                    {onShare && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          onShare();
                        }}
                        className="p-2 bg-black/60 rounded-full text-white hover:bg-black/80 active:scale-95"
                        aria-label="Share image"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    )}
                    {onDownload && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          onDownload();
                        }}
                        className="p-2 bg-black/60 rounded-full text-white hover:bg-black/80 active:scale-95"
                        aria-label="Download image"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Caption */}
          {caption && (
            <motion.p
              className="font-permanent-marker text-lg sm:text-xl mt-2 sm:mt-4 text-black text-center"
              style={{ transform: 'translateZ(40px)' }}
            >
              {caption}
            </motion.p>
          )}
        </div>
      </DraggableCardBody>
    </DraggableCardContainer>
  );
};

export default PolaroidCard;