
export function initPlayer({
  onPlayed = () => {},
  onListen = () => {},

  // Receives the localFileId string
  getLocalFile = async (localFileId) => {
    const library = window.myTuneLocalLibrary;

    if (!library?.getFile) {
      throw new Error("Local music library is not connected yet.");
    }

    return library.getFile(localFileId);
  }

} = {}) {

  const audio = document.getElementById("audio");
  const $ = id => document.getElementById(id);

  if (!audio) {
    throw new Error("Audio player element was not found.");
  }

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

  let currentObjectUrl = null;

  /* ---------------- FORMAT TIME ---------------- */

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "0:00";

    const minutes = Math.floor(seconds / 60);
    const remaining = Math.floor(seconds % 60);

    return `${minutes}:${String(remaining).padStart(2, "0")}`;
  }

  /* ---------------- CURRENT SONG ---------------- */

  function currentSong() {
    return state.queue[state.index] || null;
  }

  /* ---------------- TOAST ---------------- */

  function showToast(message) {
    window.dispatchEvent(
      new CustomEvent("mytune:toast", {
        detail: message
      })
    );
  }

  /* ---------------- RELEASE AUDIO URL ---------------- */

  function releaseAudioUrl() {
    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = null;
    }
  }

  /* ---------------- UPDATE PLAYER DETAILS ---------------- */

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

  /* ---------------- RESET PROGRESS ---------------- */

  function resetProgress() {
    $("currentTime").textContent = "0:00";
    $("duration").textContent = "0:00";
    $("seekBar").value = 0;
  }

  /* ---------------- PLAY SELECTED SONG ---------------- */

  async function playIndex(index) {

    if (!state.queue.length) return;

    state.index =
      ((index % state.queue.length) + state.queue.length) %
      state.queue.length;

    const song = currentSong();

    if (!song) return;

    state.session++;

    const currentSession = state.session;

    state.playedSession = -1;
    state.lastTime = 0;

    renderPlayer();
    resetProgress();

    audio.pause();
    audio.loop = state.repeat;

    releaseAudioUrl();

    audio.removeAttribute("src");
    audio.load();

    // Validate local file ID
    if (
      typeof song.localFileId !== "string" ||
      !song.localFileId.trim()
    ) {
      showToast(
        "This song has no valid local file ID. Please import it again."
      );
      return;
    }

    try {

      // IMPORTANT:
      // Pass localFileId, NOT the entire song object.
      const file = await getLocalFile(song.localFileId);

      // Ignore outdated requests if another song was selected.
      if (currentSession !== state.session) return;

      if (!(file instanceof Blob)) {
        throw new Error(
          "Local music file could not be found."
        );
      }

      // Create temporary audio URL.
      currentObjectUrl = URL.createObjectURL(file);

      audio.src = currentObjectUrl;
      audio.loop = state.repeat;

      await audio.play();

    } catch (error) {

      if (currentSession !== state.session) return;

      console.error(
        "Local music playback error:",
        error
      );

      showToast(
        error.message || "Unable to play this local music file."
      );

      $("playBtn").textContent = "▶";
    }
  }

  /* ---------------- NEXT SONG ---------------- */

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

  /* ---------------- SET SONG QUEUE ---------------- */

  function setQueue(songs, songId) {

    state.queue = [...songs];

    if (!state.queue.length) {

      state.index = -1;
      state.current = null;
      state.session++;

      audio.pause();

      releaseAudioUrl();

      audio.removeAttribute("src");
      audio.load();

      renderPlayer();
      resetProgress();

      return;
    }

    const index = state.queue.findIndex(
      song => song.id === songId
    );

    playIndex(index >= 0 ? index : 0);
  }

  /* ---------------- PLAY / PAUSE BUTTON ---------------- */

  $("playBtn").addEventListener("click", async () => {

    if (!currentSong()) {

      if (state.queue.length) {
        playIndex(0);
      }

      return;
    }

    if (!audio.src) {
      playIndex(state.index);
      return;
    }

    if (audio.paused) {

      try {
        await audio.play();

      } catch (error) {

        console.error(error);

        showToast("Unable to resume playback.");
      }

    } else {

      audio.pause();

    }
  });

  /* ---------------- NEXT BUTTON ---------------- */

  $("nextBtn").addEventListener("click", next);

  /* ---------------- PREVIOUS BUTTON ---------------- */

  $("prevBtn").addEventListener("click", () => {

    if (audio.currentTime > 3) {

      audio.currentTime = 0;

    } else {

      playIndex(state.index - 1);

    }
  });

  /* ---------------- SHUFFLE ---------------- */

  $("shuffleBtn").addEventListener("click", () => {

    state.shuffle = !state.shuffle;

    $("shuffleBtn").classList.toggle(
      "active",
      state.shuffle
    );
  });

  /* ---------------- REPEAT ---------------- */

  $("repeatBtn").addEventListener("click", () => {

    state.repeat = !state.repeat;

    audio.loop = state.repeat;

    $("repeatBtn").classList.toggle(
      "active",
      state.repeat
    );
  });

  /* ---------------- VOLUME ---------------- */

  $("volumeBar").addEventListener("input", event => {

    audio.volume = Number(event.target.value);

  });

  /* ---------------- SEEK BAR ---------------- */

  $("seekBar").addEventListener("input", event => {

    const percentage = Number(event.target.value);

    if (
      Number.isFinite(audio.duration) &&
      audio.duration > 0
    ) {

      audio.currentTime =
        audio.duration * percentage / 100;

    }
  });

  /* ---------------- AUDIO TIME UPDATE ---------------- */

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

  /* ---------------- AUDIO DURATION ---------------- */

  audio.addEventListener("loadedmetadata", () => {

    $("duration").textContent =
      formatTime(audio.duration);

  });

  /* ---------------- AUDIO PLAY ---------------- */

  audio.addEventListener("play", () => {

    $("playBtn").textContent = "Ⅱ";

    if (state.playedSession !== state.session) {

      state.playedSession = state.session;

      if (state.current) {
        onPlayed(state.current);
      }
    }

  });

  /* ---------------- AUDIO PAUSE ---------------- */

  audio.addEventListener("pause", () => {

    $("playBtn").textContent = "▶";

  });

  /* ---------------- AUDIO ENDED ---------------- */

  audio.addEventListener("ended", () => {

    if (!state.repeat) {
      next();
    }

  });

  /* ---------------- AUDIO ERROR ---------------- */

  audio.addEventListener("error", () => {

    if (state.current) {
      showToast("Unable to read this local music file.");
    }

  });

  /* ---------------- LIKE BUTTON ---------------- */

  $("playerLike").addEventListener("click", () => {

    if (state.current) {

      window.dispatchEvent(
        new CustomEvent("mytune:toggle-like", {
          detail: state.current
        })
      );

    }

  });

  /* ---------------- INITIAL PLAYER SETTINGS ---------------- */

  audio.volume = 0.8;

  /* ---------------- RETURN PLAYER METHODS ---------------- */

  return {

    setQueue,

    getCurrent: currentSong,

    playSong: song => setQueue([song], song.id)

  };

}
