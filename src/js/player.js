
export function initPlayer({
  onPlayed = () => {},
  onListen = () => {}
} = {}) {

  const audio = document.getElementById("audio");
  const $ = id => document.getElementById(id);

  const state = {
    queue: [],
    index: -1,
    shuffle: false,
    repeat: false,
    current: null,
    lastTime: 0,
    session: 0,
    playedSession: -1
  };

  let ytPlayer = null;
  let ytPlayerReady = null;
  let ytTimer = null;

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "0:00";

    const minutes = Math.floor(seconds / 60);
    const remaining = Math.floor(seconds % 60);

    return `${minutes}:${String(remaining).padStart(2, "0")}`;
  }

  function currentSong() {
    return state.queue[state.index] || null;
  }

  function isYouTube(song) {
    return song?.sourceType === "youtube" ||
      Boolean(song?.youtubeVideoId || song?.youtubeUrl);
  }

  function showToast(message) {
    window.dispatchEvent(
      new CustomEvent("mytune:toast", {
        detail: message
      })
    );
  }

  // UPDATE PLAYER DETAILS
  function renderPlayer() {

    const song = currentSong();

    state.current = song;

    $("playerTitle").textContent =
      song?.title || "Choose a song";

    $("playerArtist").textContent =
      song?.artist || "MyTune Player";

    $("playerLike").textContent =
      song?.liked ? "♥" : "♡";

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

  // CLEAR YOUTUBE TIMER
  function clearYTTimer() {

    if (ytTimer) {
      clearInterval(ytTimer);
      ytTimer = null;
    }

  }

  // UPDATE YOUTUBE PROGRESS
  function updateYouTubeProgress() {

    if (!ytPlayer) return;

    const current = ytPlayer.getCurrentTime();
    const duration = ytPlayer.getDuration();

    $("currentTime").textContent =
      formatTime(current);

    $("duration").textContent =
      formatTime(duration);

    $("seekBar").value = duration
      ? (current / duration) * 100
      : 0;

  }

  // TRACK YOUTUBE LISTENING TIME
  function startYTTimer() {

    clearYTTimer();

    ytTimer = setInterval(() => {

      if (!ytPlayer) return;

      const current = ytPlayer.getCurrentTime();

      updateYouTubeProgress();

      const difference = current - state.lastTime;

      if (
        difference > 0 &&
        difference <= 3 &&
        state.current
      ) {
        onListen(state.current, difference);
      }

      state.lastTime = current;

    }, 1000);

  }

  // YOUTUBE PLAYER STATE
  function handleYTStateChange(event) {

    const YT = window.YT;

    if (event.data === YT.PlayerState.PLAYING) {

      $("playBtn").textContent = "Ⅱ";

      if (state.playedSession !== state.session) {

        state.playedSession = state.session;

        onPlayed(state.current);

      }

      state.lastTime = ytPlayer.getCurrentTime();

      startYTTimer();

    }

    if (event.data === YT.PlayerState.PAUSED) {

      clearYTTimer();

      $("playBtn").textContent = "▶";

    }

    if (event.data === YT.PlayerState.ENDED) {

      clearYTTimer();

      if (state.repeat) {

        ytPlayer.seekTo(0, true);
        ytPlayer.playVideo();

      } else {

        next();

      }

    }

  }

  // LOAD OFFICIAL YOUTUBE IFRAME API
  function loadYouTubeAPI() {

    if (window.YT && window.YT.Player) {
      return Promise.resolve();
    }

    if (window.myTuneYTReadyPromise) {
      return window.myTuneYTReadyPromise;
    }

    window.myTuneYTReadyPromise = new Promise(resolve => {

      const previousCallback =
        window.onYouTubeIframeAPIReady;

      window.onYouTubeIframeAPIReady = () => {

        previousCallback?.();

        resolve();

      };

      const existing = document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]'
      );

      if (!existing) {

        const script = document.createElement("script");

        script.src =
          "https://www.youtube.com/iframe_api";

        document.head.appendChild(script);

      }

    });

    return window.myTuneYTReadyPromise;

  }

  // CREATE OR REUSE YOUTUBE PLAYER
  async function createYouTubePlayer(videoId) {

    await loadYouTubeAPI();

    if (ytPlayerReady) {

      await ytPlayerReady;

      ytPlayer.loadVideoById(videoId);

      return;

    }

    ytPlayerReady = new Promise((resolve, reject) => {

      ytPlayer = new window.YT.Player("youtubePlayer", {

        width: "100%",
        height: "315",

        videoId: videoId,

        playerVars: {
          autoplay: 1,
          controls: 1,
          rel: 0,
          playsinline: 1,
          enablejsapi: 1
        },

        events: {

          onReady: event => {

            const volume =
              Number($("volumeBar").value) * 100;

            event.target.setVolume(volume);

            event.target.playVideo();

            const iframe = event.target.getIframe();

            iframe.style.width = "100%";
            iframe.style.height = "100%";

            resolve();

          },

          onStateChange: handleYTStateChange,

          onError: error => {

            console.error(
              "YouTube player error:",
              error
            );

            showToast(
              "Unable to play this YouTube video."
            );

          }

        }

      });

    });

    try {

      await ytPlayerReady;

    } catch (error) {

      ytPlayerReady = null;
      ytPlayer = null;

      throw error;

    }

  }

  // PLAY SELECTED SONG
  async function playIndex(index) {

    if (!state.queue.length) return;

    state.index =
      (index + state.queue.length) % state.queue.length;

    const song = currentSong();

    if (!song) return;

    state.session++;

    state.playedSession = -1;

    state.lastTime = 0;

    clearYTTimer();

    renderPlayer();

    $("currentTime").textContent = "0:00";
    $("duration").textContent = "0:00";
    $("seekBar").value = 0;

    audio.pause();
    audio.loop = false;

    // YOUTUBE SONG
    if (isYouTube(song)) {

      const videoId = song.youtubeVideoId;

      if (!videoId) {

        showToast("Invalid YouTube video ID.");

        return;

      }

      $("youtubePlayerSection").style.display = "block";

      audio.removeAttribute("src");
      audio.load();

      try {

        await createYouTubePlayer(videoId);

      } catch (error) {

        console.error(error);

        showToast("Unable to load YouTube player.");

      }

      return;

    }

    // NORMAL MP3 SONG
    $("youtubePlayerSection").style.display = "none";

    if (ytPlayer) {

      try {
        ytPlayer.stopVideo();
      } catch (error) {
        console.error(error);
      }

    }

    if (!song.audioUrl) {

      showToast("This song has no audio URL.");

      return;

    }

    audio.src = song.audioUrl;

    audio.loop = state.repeat;

    try {

      await audio.play();

      onPlayed(song);

    } catch (error) {

      console.error(error);

      showToast(
        "Unable to play this audio URL. Check the direct audio link."
      );

    }

  }

  // NEXT SONG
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

  // SET SONG QUEUE
  function setQueue(songs, songId) {

    state.queue = [...songs];

    const index = state.queue.findIndex(
      song => song.id === songId
    );

    playIndex(index >= 0 ? index : 0);

  }

  // PLAY / PAUSE
  $("playBtn").addEventListener("click", async () => {

    const song = currentSong();

    if (isYouTube(song)) {

      if (!ytPlayer) {

        playIndex(state.index);

        return;

      }

      if (
        ytPlayer.getPlayerState() ===
        window.YT.PlayerState.PLAYING
      ) {

        ytPlayer.pauseVideo();

      } else {

        ytPlayer.playVideo();

      }

      return;

    }

    if (!audio.src) {

      if (state.queue.length) {
        playIndex(state.index);
      }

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

  // NEXT BUTTON
  $("nextBtn").addEventListener("click", next);

  // PREVIOUS BUTTON
  $("prevBtn").addEventListener("click", () => {

    if (isYouTube(currentSong()) && ytPlayer) {

      if (ytPlayer.getCurrentTime() > 3) {

        ytPlayer.seekTo(0, true);

      } else {

        playIndex(state.index - 1);

      }

    } else if (audio.currentTime > 3) {

      audio.currentTime = 0;

    } else {

      playIndex(state.index - 1);

    }

  });

  // SHUFFLE
  $("shuffleBtn").addEventListener("click", () => {

    state.shuffle = !state.shuffle;

    $("shuffleBtn").classList.toggle(
      "active",
      state.shuffle
    );

  });

  // REPEAT
  $("repeatBtn").addEventListener("click", () => {

    state.repeat = !state.repeat;

    audio.loop = state.repeat;

    $("repeatBtn").classList.toggle(
      "active",
      state.repeat
    );

  });

  // VOLUME
  $("volumeBar").addEventListener("input", event => {

    const volume = Number(event.target.value);

    audio.volume = volume;

    if (ytPlayer) {
      ytPlayer.setVolume(volume * 100);
    }

  });

  // SEEK BAR
  $("seekBar").addEventListener("input", event => {

    const percentage = Number(event.target.value);

    if (isYouTube(currentSong()) && ytPlayer) {

      const duration = ytPlayer.getDuration();

      if (duration) {

        ytPlayer.seekTo(
          duration * percentage / 100,
          true
        );

      }

    } else if (audio.duration) {

      audio.currentTime =
        audio.duration * percentage / 100;

    }

  });

  // MP3 TIME UPDATE
  audio.addEventListener("timeupdate", () => {

    $("currentTime").textContent =
      formatTime(audio.currentTime);

    $("seekBar").value = audio.duration
      ? (audio.currentTime / audio.duration) * 100
      : 0;

    const difference =
      audio.currentTime - state.lastTime;

    if (
      difference > 0 &&
      difference <= 3 &&
      state.current
    ) {

      onListen(state.current, difference);

    }

    state.lastTime = audio.currentTime;

  });

  // MP3 DURATION
  audio.addEventListener("loadedmetadata", () => {

    $("duration").textContent =
      formatTime(audio.duration);

  });

  // MP3 PLAY
  audio.addEventListener("play", () => {

    $("playBtn").textContent = "Ⅱ";

  });

  // MP3 PAUSE
  audio.addEventListener("pause", () => {

    $("playBtn").textContent = "▶";

  });

  // MP3 ENDED
  audio.addEventListener("ended", () => {

    if (!state.repeat) {
      next();
    }

  });

  // LIKE BUTTON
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
