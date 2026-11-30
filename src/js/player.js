
export function initPlayer({ onPlayed = () => {}, onListen = () => {} } = {}) {

  const audio = document.getElementById("audio");

  const $ = id => document.getElementById(id);

  const state = {
    queue: [],
    index: -1,
    shuffle: false,
    repeat: false,
    current: null,
    lastTime: 0
  };

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "0:00";

    const minutes = Math.floor(seconds / 60);
    const remaining = Math.floor(seconds % 60);

    return `${minutes}:${String(remaining).padStart(2, "0")}`;
  }

  function currentSong() {
    return state.queue[state.index] || null;
  }

  function renderPlayer() {
    const song = currentSong();

    state.current = song;

    $("playerTitle").textContent = song?.title || "Choose a song";
    $("playerArtist").textContent = song?.artist || "MyTune Player";
    $("playerLike").textContent = song?.liked ? "♥" : "♡";

    const cover = $("playerCover");
    cover.replaceChildren();

    if (song?.coverUrl) {
      const img = document.createElement("img");
      img.src = song.coverUrl;
      img.alt = "Album cover";
      img.onerror = () => {
        cover.textContent = "♪";
      };
      cover.appendChild(img);
    } else {
      cover.textContent = "♪";
    }
  }

  async function playIndex(index) {
    if (!state.queue.length) return;

    state.index =
      (index + state.queue.length) % state.queue.length;

    const song = currentSong();

    if (!song?.audioUrl) return;

    audio.src = song.audioUrl;
    state.lastTime = 0;

    renderPlayer();

    try {
      await audio.play();
      onPlayed(song);
    } catch (error) {
      console.error(error);

      window.dispatchEvent(
        new CustomEvent("mytune:toast", {
          detail: "Unable to play this audio URL. Check the direct audio link."
        })
      );
    }
  }

  function next() {
    if (!state.queue.length) return;

    if (state.shuffle && state.queue.length > 1) {
      let nextIndex;

      do {
        nextIndex = Math.floor(
          Math.random() * state.queue.length
        );
      } while (nextIndex === state.index);

      playIndex(nextIndex);
    } else {
      playIndex(state.index + 1);
    }
  }

  function setQueue(songs, songId) {
    state.queue = [...songs];

    const index = state.queue.findIndex(
      song => song.id === songId
    );

    playIndex(index >= 0 ? index : 0);
  }

  $("playBtn").addEventListener("click", async () => {
    if (!audio.src) {
      if (state.queue.length) playIndex(state.index);
      return;
    }

    if (audio.paused) {
      try {
        await audio.play();
      } catch (error) {
        console.error(error);
      }
    } else {
      audio.pause();
    }
  });

  $("nextBtn").addEventListener("click", next);

  $("prevBtn").addEventListener("click", () => {
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
    } else {
      playIndex(state.index - 1);
    }
  });

  $("shuffleBtn").addEventListener("click", () => {
    state.shuffle = !state.shuffle;
    $("shuffleBtn").classList.toggle("active", state.shuffle);
  });

  $("repeatBtn").addEventListener("click", () => {
    state.repeat = !state.repeat;
    audio.loop = state.repeat;
    $("repeatBtn").classList.toggle("active", state.repeat);
  });

  $("volumeBar").addEventListener("input", event => {
    audio.volume = Number(event.target.value);
  });

  $("seekBar").addEventListener("input", event => {
    if (audio.duration) {
      audio.currentTime =
        audio.duration * Number(event.target.value) / 100;
    }
  });

  audio.addEventListener("timeupdate", () => {
    $("currentTime").textContent =
      formatTime(audio.currentTime);

    $("seekBar").value = audio.duration
      ? (audio.currentTime / audio.duration) * 100
      : 0;

    const difference = audio.currentTime - state.lastTime;

    if (difference > 0 && difference <= 3 && state.current) {
      onListen(state.current, difference);
    }

    state.lastTime = audio.currentTime;
  });

  audio.addEventListener("loadedmetadata", () => {
    $("duration").textContent = formatTime(audio.duration);
  });

  audio.addEventListener("play", () => {
    $("playBtn").textContent = "Ⅱ";
  });

  audio.addEventListener("pause", () => {
    $("playBtn").textContent = "▶";
  });

  audio.addEventListener("ended", () => {
    if (!state.repeat) next();
  });

  $("playerLike").addEventListener("click", () => {
    if (state.current) {
      window.dispatchEvent(
        new CustomEvent("mytune:toggle-like", {
          detail: state.current
        })
      );
    }
  });

  audio.volume = 0.8;

  return {
    setQueue,
    getCurrent: currentSong,
    playSong: song => setQueue([song], song.id)
  };
}
