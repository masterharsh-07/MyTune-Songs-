
import Chart from "chart.js/auto";

import {
  collection,
  getDocs,
  query,
  orderBy
} from "firebase/firestore";

import { db } from "./firebase.js";

let playsChart = null;

export async function renderStatistics(uid, songs, playlists) {

  const historyRef = collection(
    db,
    "users",
    uid,
    "listeningHistory"
  );

  const snapshot = await getDocs(
    query(historyRef, orderBy("playedAt", "desc"))
  );

  const history = snapshot.docs.map(item => item.data());

  const totalPlays = history.length;

  const totalSeconds = history.reduce(
    (total, item) => total + (item.listenedSeconds || 0),
    0
  );

  document.getElementById("totalPlays").textContent =
    totalPlays;

  document.getElementById("minutesListened").textContent =
    Math.floor(totalSeconds / 60);

  document.getElementById("songCount").textContent =
    songs.length;

  document.getElementById("playlistCount").textContent =
    playlists.length;

  const counts = {};

  history.forEach(item => {
    const title = item.title || "Unknown Song";
    counts[title] = (counts[title] || 0) + 1;
  });

  const topSongs = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7);

  if (playsChart) {
    playsChart.destroy();
  }

  const canvas = document.getElementById("playsChart");

  playsChart = new Chart(canvas, {
    type: "bar",

    data: {
      labels: topSongs.map(item => item[0]),

      datasets: [{
        label: "Number of Plays",
        data: topSongs.map(item => item[1]),
        backgroundColor: "#FF8A35",
        borderRadius: 7
      }]
    },

    options: {
      responsive: true,

      plugins: {
        legend: {
          display: false
        }
      },

      scales: {
        x: {
          ticks: { color: "#aaa" },
          grid: { display: false }
        },

        y: {
          beginAtZero: true,
          ticks: {
            color: "#aaa",
            precision: 0
          },
          grid: {
            color: "#383838"
          }
        }
      }
    }
  });
}
