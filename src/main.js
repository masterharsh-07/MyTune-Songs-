
import "./css/style.css";
import "./css/responsive.css";

import { requireAuth, logout } from "./js/auth.js";

import {
  removeSong,
  toggleSongLike,
  listenToSongs,
  incrementSongPlay
} from "./js/songs.js";

import {
  createPlaylist,
  deletePlaylist,
  addSongToPlaylist,
  listenToPlaylists
} from "./js/playlists.js";

import { initPlayer } from "./js/player.js";

import {
  recordPlay,
  addListeningTime
} from "./js/tracker.js";

import { renderStatistics } from "./js/statistics.js";

import {
  importMusicFolder,
  getLocalFile,
  removeLocalFile
} from "./js/localLibrary.js";

/* ---------------- GLOBAL VARIABLES ---------------- */

let user = null;
let songs = [];
let playlists = [];
let player = null;

let stopSongsListener = null;
let stopPlaylistsListener = null;
let toastTimer = null;

/* ---------------- HELPER FUNCTIONS ---------------- */

const $ = id => document.getElementById(id);

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showToast(message) {
  const toast = $("toast");

  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

window.addEventListener("mytune:toast", event => {
  showToast(event.detail);
});

/* ---------------- SONG HTML ---------------- */

function songCover(song) {
  if (song.coverUrl) {
    return `
      <img
        src="${escapeHTML(song.coverUrl)}"
        alt="Song cover"
        onerror="this.remove()"
      >
    `;
  }

  return "♪";
}

function songCard(song) {
  return `
    <article class="song-card">

      <div class="cover">
        ${songCover(song)}
      </div>

      <h3>${escapeHTML(song.title)}</h3>

      <p>${escapeHTML(song.artist)}</p>

      <div class="card-actions">

        <button data-play="${escapeHTML(song.id)}">
          ▶ Play
        </button>

        <button data-like="${escapeHTML(song.id)}">
          ${song.liked ? "♥" : "♡"}
        </button>

        <button
          data-add-playlist="${escapeHTML(song.id)}"
          title="Add to playlist"
        >
          +
        </button>

      </div>

    </article>
  `;
}

function songRow(song) {
  return `
    <div class="song-row">

      <div class="cover">
        ${songCover(song)}
      </div>

      <div class="song-details">

        <strong>${escapeHTML(song.title)}</strong>

        <small>
          ${escapeHTML(song.artist)}
          ${song.album
            ? " · " + escapeHTML(song.album)
            : ""}
        </small>

      </div>

      <button
        data-play="${escapeHTML(song.id)}"
        title="Play"
      >
        ▶
      </button>

      <button
        data-like="${escapeHTML(song.id)}"
        title="Like"
      >
        ${song.liked ? "♥" : "♡"}
      </button>

      <button
        data-add-playlist="${escapeHTML(song.id)}"
        title="Add to playlist"
      >
        +
      </button>

      <button
        data-delete="${escapeHTML(song.id)}"
        title="Delete"
      >
        ×
      </button>

    </div>
  `;
}

/* ---------------- RENDER WEBSITE ---------------- */

function render() {
  $("recentSongs").innerHTML = songs.length
    ? songs.slice(0, 6).map(songCard).join("")
    : `
      <div class="empty-state">
        Your music collection is waiting.
        Add your first song!
      </div>
    `;

  $("librarySongs").innerHTML = songs.length
    ? songs.map(songRow).join("")
    : `
      <div class="empty-state">
        No songs added yet.
      </div>
    `;

  const liked = songs.filter(song => song.liked);

  $("likedCount").textContent = `${liked.length} songs`;

  $("likedSongs").innerHTML = liked.length
    ? liked.map(songRow).join("")
    : `
      <div class="empty-state">
        Your liked songs will appear here.
      </div>
    `;

  $("homePlaylists").innerHTML = playlists.length
    ? playlists.map(playlist => `
        <article class="playlist-card">

          <div class="cover">♫</div>

          <h3>${escapeHTML(playlist.name)}</h3>

          <p>
            ${(playlist.songIds || []).length} songs
          </p>

          <div class="card-actions">

            <button
              data-playlist="${escapeHTML(playlist.id)}"
            >
              ▶ Play
            </button>

            <button
              data-delete-playlist="${escapeHTML(playlist.id)}"
            >
              ×
            </button>

          </div>

        </article>
      `).join("")
    : `
      <div class="empty-state">
        Create your first playlist.
      </div>
    `;

  $("songCount").textContent = songs.length;
  $("playlistCount").textContent = playlists.length;

  if (player?.getCurrent()) {
    const current = songs.find(
      song => song.id === player.getCurrent().id
    );

    $("playerLike").textContent =
      current?.liked ? "♥" : "♡";
  }
}

/* ---------------- NAVIGATION ---------------- */

function showView(viewName) {
  document.querySelectorAll(".view").forEach(view => {
    view.classList.toggle(
      "active",
      view.id === `view-${viewName}`
    );
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.view === viewName
    );
  });

  if (viewName === "stats") {
    renderStatistics(user.uid, songs, playlists)
      .catch(error => {
        console.error(error);
        showToast("Unable to load statistics.");
      });
  }

  if (viewName === "search") {
    $("searchInput").focus();
  }
}

/* ---------------- PLAY SONG ---------------- */

function playSong(songId) {
  const song = songs.find(item => item.id === songId);

  if (!song) return;

  player.setQueue(songs, songId);
}

/* ---------------- LIKE SONG ---------------- */

async function likeSong(songId) {
  const song = songs.find(item => item.id === songId);

  if (!song) return;

  try {
    await toggleSongLike(
      user.uid,
      song.id,
      song.liked || false
    );

    showToast(
      song.liked
        ? "Removed from Liked Songs"
        : "Added to Liked Songs"
    );
  } catch (error) {
    console.error(error);
    showToast("Unable to update liked song.");
  }
}

/* ---------------- ADD TO PLAYLIST ---------------- */

async function addToPlaylist(songId) {
  if (!playlists.length) {
    showToast("Create a playlist first.");
    return;
  }

  const options = playlists
    .map((playlist, index) =>
      `${index + 1}. ${playlist.name}`
    )
    .join("\n");

  const answer = prompt(
    "Choose a playlist by entering its number:\n\n" +
    options
  );

  if (answer === null) return;

  const index = Number(answer) - 1;

  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= playlists.length
  ) {
    showToast("Invalid playlist selection.");
    return;
  }

  try {
    await addSongToPlaylist(
      user.uid,
      playlists[index].id,
      songId
    );

    showToast("Song added to playlist.");
  } catch (error) {
    console.error(error);
    showToast("Unable to add song.");
  }
}

/* ---------------- IMPORT LOCAL MUSIC ---------------- */

async function handleImportMusic() {
  if (!user) {
    showToast("Please login first.");
    return;
  }

  try {
    showToast("Select your music folder...");

    const result = await importMusicFolder(
      user.uid,
      progress => {
        if (progress.stage === "scanning") {
          showToast("Scanning music folder...");
        }

        if (progress.stage === "importing") {
          showToast(
            `Importing ${progress.current}/${progress.total} songs...`
          );
        }
      }
    );

    if (result.imported > 0 && result.failed === 0) {
      showToast(
        `Successfully imported ${result.imported} songs!`
      );
    } else if (result.imported > 0) {
      showToast(
        `Imported ${result.imported} songs. ${result.failed} failed.`
      );
    } else if (result.total === 0) {
      showToast("No supported audio files found in this folder.");
    } else {
      showToast("No songs were imported. Please check your files.");
    }

    if (result.imported > 0) {
      showView("library");
    }

  } catch (error) {
    if (error.name === "AbortError") {
      console.log("Folder selection was cancelled by the user.");
      return;
    }

    console.error("Music import error:", error);

    showToast(
      error.message || "Unable to import music folder."
    );
  }
}

/* ---------------- PAGE EVENTS ---------------- */

document.addEventListener("click", async event => {
  const nav = event.target.closest("[data-view]");

  if (nav) {
    showView(nav.dataset.view);
    return;
  }

  const goto = event.target.closest("[data-goto]");

  if (goto) {
    showView(goto.dataset.goto);
    return;
  }

  const play = event.target.closest("[data-play]");

  if (play) {
    playSong(play.dataset.play);
    return;
  }

  const like = event.target.closest("[data-like]");

  if (like) {
    await likeSong(like.dataset.like);
    return;
  }

  const addTo = event.target.closest("[data-add-playlist]");

  if (addTo) {
    await addToPlaylist(addTo.dataset.addPlaylist);
    return;
  }

  /* DELETE SONG */

  const deleteButton = event.target.closest("[data-delete]");

  if (deleteButton) {
    if (!confirm("Delete this song from your library?")) {
      return;
    }

    const songId = deleteButton.dataset.delete;
    const song = songs.find(item => item.id === songId);

    try {
      await removeSong(user.uid, songId);

      if (song?.localFileId) {
        try {
          await removeLocalFile(song.localFileId);
        } catch (fileError) {
          console.error(
            "Unable to remove local file reference:",
            fileError
          );
        }
      }

      showToast("Song deleted.");
    } catch (error) {
      console.error(error);
      showToast("Unable to delete song.");
    }

    return;
  }

  /* DELETE PLAYLIST */

  const deletePlaylistButton =
    event.target.closest("[data-delete-playlist]");

  if (deletePlaylistButton) {
    if (!confirm("Delete this playlist?")) return;

    try {
      await deletePlaylist(
        user.uid,
        deletePlaylistButton.dataset.deletePlaylist
      );

      showToast("Playlist deleted.");
    } catch (error) {
      console.error(error);
      showToast("Unable to delete playlist.");
    }

    return;
  }

  /* PLAY PLAYLIST */

  const playPlaylist =
    event.target.closest("[data-playlist]");

  if (playPlaylist) {
    const playlist = playlists.find(
      item => item.id === playPlaylist.dataset.playlist
    );

    if (!playlist) return;

    const playlistSongs = songs.filter(
      song => (playlist.songIds || []).includes(song.id)
    );

    if (!playlistSongs.length) {
      showToast("This playlist is empty.");
      return;
    }

    player.setQueue(
      playlistSongs,
      playlistSongs[0].id
    );
  }
});

/* ---------------- PLAYER LIKE BUTTON ---------------- */

window.addEventListener("mytune:toggle-like", event => {
  likeSong(event.detail.id);
});

/* ---------------- LOGOUT ---------------- */

$("logoutBtn").addEventListener("click", async () => {
  try {
    if (stopSongsListener) stopSongsListener();
    if (stopPlaylistsListener) stopPlaylistsListener();

    await logout();
  } catch (error) {
    console.error(error);
    showToast("Unable to logout.");
  }
});

/* ---------------- ADD SONG BUTTONS ---------------- */

/*
  Both buttons now import music from the device.
  The old URL-based song form is no longer used.
*/

$("addSongBtn").addEventListener(
  "click",
  handleImportMusic
);

$("libraryAddBtn").addEventListener(
  "click",
  handleImportMusic
);

/* ---------------- CREATE PLAYLIST ---------------- */

$("createPlaylistBtn").addEventListener("click", () => {
  $("playlistDialog").showModal();
});

$("playlistForm").addEventListener("submit", async event => {
  event.preventDefault();

  const form = event.currentTarget;

  const data = Object.fromEntries(
    new FormData(form)
  );

  try {
    await createPlaylist(user.uid, data);

    form.reset();
    $("playlistDialog").close();

    showToast("Playlist created successfully.");
  } catch (error) {
    console.error(error);
    showToast("Unable to create playlist.");
  }
});

/* ---------------- CLOSE DIALOGS ---------------- */

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    const dialog = $(button.dataset.close);

    if (dialog?.open) {
      dialog.close();
    }
  });
});

/* ---------------- SEARCH ---------------- */

$("searchInput").addEventListener("input", event => {
  const query = event.target.value
    .toLowerCase()
    .trim();

  const results = songs.filter(song => {
    const searchable =
      `${song.title} ${song.artist} ${song.album || ""}`
        .toLowerCase();

    return searchable.includes(query);
  });

  $("searchResults").innerHTML = results.length
    ? results.map(songCard).join("")
    : `
      <div class="empty-state">
        No matching songs found.
      </div>
    `;
});

/* ---------------- BACK AND FORWARD ---------------- */

$("backBtn").addEventListener("click", () => {
  showView("home");
});

$("forwardBtn").addEventListener("click", () => {
  showView("library");
});

/* ---------------- FIREBASE AUTHENTICATION ---------------- */

requireAuth(async signedInUser => {
  user = signedInUser;

  const name =
    user.displayName ||
    user.email?.split("@")[0] ||
    "MyTune User";

  $("userName").textContent = name;
  $("userEmail").textContent = user.email || "";

  $("userAvatar").textContent =
    name.charAt(0).toUpperCase();

  $("topAvatar").textContent =
    name.charAt(0).toUpperCase();

  /* INITIALISE PLAYER */

  let currentHistoryId = null;
  let historyReady = Promise.resolve();

  player = initPlayer({
    getLocalFile,

    onPlayed: async song => {
      historyReady = (async () => {
        currentHistoryId = await recordPlay(
          user.uid,
          song
        );

        await incrementSongPlay(
          user.uid,
          song.id
        );
      })();

      try {
        await historyReady;
      } catch (error) {
        console.error(
          "Listening history error:",
          error
        );
      }
    },

    onListen: async (song, seconds) => {
      try {
        await historyReady;

        if (currentHistoryId) {
          await addListeningTime(
            user.uid,
            currentHistoryId,
            seconds
          );
        }
      } catch (error) {
        console.error(
          "Listening time error:",
          error
        );
      }
    }
  });

  /* REAL-TIME SONG UPDATES */

  stopSongsListener = listenToSongs(
    user.uid,

    updatedSongs => {
      songs = updatedSongs;
      render();
    },

    error => {
      console.error(error);

      showToast(
        "Unable to load your songs. Check Firestore rules."
      );
    }
  );

  /* REAL-TIME PLAYLIST UPDATES */

  stopPlaylistsListener = listenToPlaylists(
    user.uid,

    updatedPlaylists => {
      playlists = updatedPlaylists;
      render();
    },

    error => {
      console.error(error);
      showToast("Unable to load playlists.");
    }
  );
});
