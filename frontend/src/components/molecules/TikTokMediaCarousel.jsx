import React, { useState, useEffect, useCallback, useRef } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { Film } from 'lucide-react';

const TRANSITION_EFFECTS = [
  { inClass: 'fx-swipe-up-in', outClass: 'fx-swipe-up-out' },
  { inClass: 'fx-curtain-in', outClass: 'fx-curtain-out' },
  { inClass: 'fx-cube-in', outClass: 'fx-cube-out' },
  { inClass: 'fx-zoom-in', outClass: 'fx-zoom-out' },
  { inClass: 'fx-diagonal-in', outClass: 'fx-diagonal-out' }
];

export function TikTokMediaCarousel({
  items = [],
  mediaFit = 'cover',
  slideDurationMs = 20000,
  onZoomImage = null
}) {
  const [slideState, setSlideState] = useState({
    index: 0,
    prevItem: null,
    transitionKey: 0
  });
  const [singleVideoFailed, setSingleVideoFailed] = useState(false);
  const clearPrevTimerRef = useRef(null);
  const itemsRef = useRef(items);

  useEffect(() => {
    itemsRef.current = items;
    setSingleVideoFailed(false);
  }, [items]);

  const count = items.length;
  const safeIndex = count > 0 ? slideState.index % count : 0;
  const activeItem = count > 0 ? items[safeIndex] : null;
  const activeItemId = activeItem?.id || '';
  const isVideo = activeItem?.mediaType === 'video';
  const currentEffect = TRANSITION_EFFECTS[slideState.transitionKey % TRANSITION_EFFECTS.length];

  const advanceSlide = useCallback(() => {
    const currentItems = itemsRef.current || [];
    const currentCount = currentItems.length;
    if (currentCount <= 1) return;

    setSlideState((prev) => {
      const currIdx = prev.index % currentCount;
      const nextIdx = (currIdx + 1) % currentCount;
      return {
        index: nextIdx,
        prevItem: currentItems[currIdx] || null,
        transitionKey: prev.transitionKey + 1
      };
    });

    if (clearPrevTimerRef.current) {
      clearTimeout(clearPrevTimerRef.current);
    }
    clearPrevTimerRef.current = setTimeout(() => {
      setSlideState((prev) => ({ ...prev, prevItem: null }));
    }, 900);
  }, []);

  useEffect(() => {
    return () => {
      if (clearPrevTimerRef.current) {
        clearTimeout(clearPrevTimerRef.current);
      }
    };
  }, []);

  // Auto-advance images every 20 seconds (videos advance onEnded)
  useEffect(() => {
    if (!activeItemId || count <= 1 || isVideo) return undefined;

    const timer = setTimeout(() => {
      advanceSlide();
    }, slideDurationMs);

    return () => clearTimeout(timer);
  }, [activeItemId, count, isVideo, slideDurationMs, advanceSlide, slideState.transitionKey]);

  if (!activeItem) return null;

  const renderMediaElement = (item, isPrev = false) => {
    const resolvedUrl = apiClient.resolveAssetUrl(item.url);
    const objectFitStyle = mediaFit === 'contain' ? 'contain' : 'cover';

    if (item.mediaType === 'video') {
      if (!isPrev && count === 1 && singleVideoFailed) {
        return (
          <div
            style={{
              width: '100%',
              height: '100%',
              background: '#0F172A',
              color: '#CBD5E1',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: 16,
              textAlign: 'center'
            }}
          >
            <Film size={28} color="#F59E0B" />
            <div style={{ fontSize: '0.76rem', fontWeight: 700, lineHeight: 1.4 }}>
              Video tidak didukung browser.<br />Gunakan format MP4 (H.264) atau WEBM.
            </div>
          </div>
        );
      }

      return (
        <video
          key={`${item.id}-${isPrev ? 'prev' : slideState.transitionKey}`}
          src={resolvedUrl}
          autoPlay={!isPrev}
          muted
          playsInline
          loop={!isPrev && count === 1}
          onEnded={!isPrev && count > 1 ? advanceSlide : undefined}
          onError={
            !isPrev
              ? count > 1
                ? advanceSlide
                : () => setSingleVideoFailed(true)
              : undefined
          }
          style={{
            width: '100%',
            height: '100%',
            objectFit: objectFitStyle,
            objectPosition: 'center',
            display: 'block',
            background: '#0F172A'
          }}
        />
      );
    }

    const useKenBurns = !isPrev && objectFitStyle === 'cover';

    return (
      <img
        src={resolvedUrl}
        alt={item.title || 'Poster Meja'}
        className={useKenBurns ? 'tiktok-kenburns' : undefined}
        onClick={() => {
          if (!isPrev && onZoomImage) {
            onZoomImage(item);
          }
        }}
        style={{
          width: '100%',
          height: '100%',
          objectFit: objectFitStyle,
          objectPosition: 'center',
          display: 'block',
          cursor: !isPrev && onZoomImage ? 'zoom-in' : 'default',
          animationDuration: useKenBurns ? `${slideDurationMs}ms` : undefined
        }}
      />
    );
  };

  return (
    <div className="tiktok-carousel-root">
      {/* Slim Top Progress Bar for Images */}
      {count > 1 && !isVideo && (
        <div className="tiktok-progress-track">
          <div
            key={`prog-${activeItem.id}-${slideState.transitionKey}`}
            className="tiktok-progress-fill"
            style={{ animationDuration: `${slideDurationMs}ms` }}
          />
        </div>
      )}

      {/* Outgoing Slide */}
      {slideState.prevItem && (
        <div
          key={`out-${slideState.prevItem.id}-${slideState.transitionKey}`}
          className={`tiktok-slide-layer ${currentEffect.outClass}`}
        >
          {renderMediaElement(slideState.prevItem, true)}
        </div>
      )}

      {/* Active Slide with Rotating Cinematic GPU Transition */}
      <div
        key={`in-${activeItem.id}-${slideState.transitionKey}`}
        className={`tiktok-slide-layer ${slideState.transitionKey > 0 ? currentEffect.inClass : ''}`}
      >
        {renderMediaElement(activeItem, false)}
      </div>

      {/* Golden Shimmer Glint during Slide Transition */}
      {slideState.prevItem && (
        <div
          key={`glint-${slideState.transitionKey}`}
          className="tiktok-transition-glint"
        />
      )}

      {/* Video Badge */}
      {isVideo && (
        <div
          style={{
            position: 'absolute',
            top: 8,
            left: 8,
            zIndex: 8,
            background: 'rgba(15, 23, 42, 0.72)',
            color: '#FFFFFF',
            borderRadius: 999,
            padding: '2px 8px',
            fontSize: '0.64rem',
            fontWeight: 800,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            backdropFilter: 'blur(3px)'
          }}
        >
          <Film size={11} />
          <span>VIDEO</span>
        </div>
      )}
    </div>
  );
}
