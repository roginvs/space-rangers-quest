import * as React from "react";

function getRandom<T>(list: T[]): T {
  const i = Math.floor(Math.random() * list.length);
  return list[i];
}

function useDocumentHidden() {
  const [hidden, setHidden] = React.useState(document.visibilityState === "hidden");

  React.useEffect(() => {
    const update = () => {
      setHidden(document.visibilityState === "hidden");
    };
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  });

  return hidden;
}

/**
 * Keeps one persistent <audio> element and only changes its src.
 * Safari (especially iOS) allows playback per media element after a user gesture,
 * so a newly created <audio> element may fail to play until the next click.
 */
export function Music({ urls: nullableUrls }: { urls: (string | null)[] }) {
  const audioElement = React.useRef<HTMLAudioElement | null>(null);
  const urls = nullableUrls.map((x) => x || "").filter((x) => x);
  const urlsKey = urls.join("\n");
  const [endedCount, setEndedCount] = React.useState(0);
  // New random track when the list changes or the current track ends
  const url = React.useMemo(() => getRandom(urls), [urlsKey, endedCount]);
  const isHidden = useDocumentHidden();

  React.useEffect(() => {
    if (isHidden || !url) {
      if (audioElement.current) {
        void audioElement.current.pause();
      }
      return;
    }

    const play = () => {
      if (!audioElement.current) {
        return;
      }
      audioElement.current.volume = 0.8;
      void audioElement.current.play();
    };
    document.addEventListener("click", play);
    document.addEventListener("touchstart", play);
    play();
    return () => {
      document.removeEventListener("click", play);
      document.removeEventListener("touchstart", play);
    };
  }, [url, endedCount, isHidden]);

  return (
    <audio
      controls={false}
      onEnded={() => {
        setEndedCount(endedCount + 1);
      }}
      src={url || undefined}
      ref={audioElement}
    />
  );
}
