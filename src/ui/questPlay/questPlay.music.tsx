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
 *
 * When urls list changes then a new random track is chosen.
 * Same urls list across re-renders keeps the current track playing.
 * Empty urls list means silence.
 */
export function Music({ urls: nullableUrls }: { urls: (string | null)[] }) {
  const audioElement = React.useRef<HTMLAudioElement | null>(null);
  const urls = nullableUrls.filter((x): x is string => !!x);
  const urlsKey = urls.join("\n");
  const urlsRef = React.useRef(urls);
  urlsRef.current = urls;
  const isHidden = useDocumentHidden();

  const playRandomUrl = React.useCallback(() => {
    const audio = audioElement.current;
    if (!audio) {
      return;
    }
    const url = getRandom(urlsRef.current);
    if (!url) {
      audio.pause();
      audio.removeAttribute("src");
      return;
    }
    audio.src = url;
    if (document.visibilityState !== "hidden") {
      audio.volume = 0.8;
      void audio.play();
    }
  }, []);

  React.useEffect(() => {
    playRandomUrl();
  }, [urlsKey]);

  React.useEffect(() => {
    if (isHidden) {
      if (audioElement.current) {
        void audioElement.current.pause();
      }
      return;
    }

    const play = () => {
      if (!audioElement.current || !audioElement.current.getAttribute("src")) {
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
  }, [urlsKey, isHidden]);

  return <audio controls={false} onEnded={playRandomUrl} ref={audioElement} />;
}
