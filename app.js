(function () {
	"use strict";

	var MAX_GUESSES = 6;
	var LENGTH = 8;
	var ALL_NAMES = ["Verity", "Cruelty", "Lovity", "Falsity"];
	var ALL_IMAGES = [
		"assets/verity.png",
		"assets/cruelty.png",
		"assets/lovity.png",
		"assets/falsity.png"
	];
	var ALL_SOUNDS = [
		"assets/verity.mp3",
		"assets/cruelty.mp3",
		"assets/lovity.mp3",
		"assets/falsity.mp3"
	];
	var ACTIVE = [0, 1, 2, 3];
	var STORAGE_KEY = "verityle-infinite-v2";
	var SETTINGS_KEY = "verityle-settings-v1";

	var boardEl = document.getElementById("board");
	var choicesEl = document.getElementById("choices");
	var backspaceBtn = document.getElementById("backspace");
	var submitBtn = document.getElementById("submit");
	var newGameBtn = document.getElementById("new-game");
	var modalEl = document.getElementById("modal");
	var titleEl = document.getElementById("results-title");
	var shareEl = document.getElementById("share");
	var copyBtn = document.getElementById("copy");
	var closeBtn = document.getElementById("close");
	var rowsSlider = document.getElementById("rows");
	var rowsValue = document.getElementById("rows-value");
	var colsSlider = document.getElementById("cols");
	var colsValue = document.getElementById("cols-value");
	var veritiesEl = document.getElementById("verities");
	var bestScoreEl = document.getElementById("best-score");
	var resetStatsBtn = document.getElementById("reset-stats");

	var target = [];
	var currentGuess = [];
	var guesses = [];
	var results = [];
	var showResults = false;
	var copied = false;
	var started = false;
	var bestScores = {};

	function configKey() {
		return MAX_GUESSES + "x" + LENGTH + "x" + ACTIVE.join("");
	}

	function getBest() {
		return bestScores[configKey()] || null;
	}

	function getNames() {
		var out = [];
		for (var i = 0; i < ACTIVE.length; i++) {
			out.push(ALL_NAMES[ACTIVE[i]]);
		}
		return out;
	}

	function getImages() {
		var out = [];
		for (var i = 0; i < ACTIVE.length; i++) {
			out.push(ALL_IMAGES[ACTIVE[i]]);
		}
		return out;
	}

	function getSounds() {
		var out = [];
		for (var i = 0; i < ACTIVE.length; i++) {
			out.push(ALL_SOUNDS[ACTIVE[i]]);
		}
		return out;
	}

	function randomTarget() {
		var namesCount = ACTIVE.length;
		var out = [];
		for (var i = 0; i < LENGTH; i++) {
			out.push(Math.floor(Math.random() * namesCount));
		}
		return out;
	}

	function evaluate(guess, answer) {
		var res = new Array(LENGTH);
		var remaining = answer.slice();
		var i;
		for (i = 0; i < LENGTH; i++) {
			res[i] = "absent";
		}
		for (i = 0; i < LENGTH; i++) {
			if (guess[i] === answer[i]) {
				res[i] = "correct";
				remaining[i] = -1;
			}
		}
		for (i = 0; i < LENGTH; i++) {
			if (res[i] === "correct") continue;
			var j = remaining.indexOf(guess[i]);
			if (j !== -1) {
				res[i] = "present";
				remaining[j] = -1;
			}
		}
		return res;
	}

	function isSolved() {
		return results.some(function (row) {
			return row.every(function (s) {
				return s === "correct";
			});
		});
	}

	function isOver() {
		return guesses.length >= MAX_GUESSES || isSolved();
	}

	function settingsLocked() {
		return started && !isOver();
	}

	function save() {
		try {
			localStorage.setItem(
				STORAGE_KEY,
				JSON.stringify({
					target: target,
					currentGuess: currentGuess,
					guesses: guesses,
					results: results,
					showResults: showResults
				})
			);
		} catch (err) {
			console.warn("Unable to save the Verityle game.", err);
		}
	}

	function restore() {
		var raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return false;
		try {
			var data = JSON.parse(raw);
			if (
				typeof data !== "object" ||
				!data ||
				!Array.isArray(data.target) ||
				data.target.length !== LENGTH ||
				data.target.some(function (v) {
					return typeof v !== "number" || v < 0 || v >= ACTIVE.length;
				}) ||
				!Array.isArray(data.currentGuess) ||
				!Array.isArray(data.guesses) ||
				!Array.isArray(data.results)
			) {
				throw new Error("Stored game has an invalid format.");
			}
			target = data.target;
			currentGuess = data.currentGuess;
			guesses = data.guesses;
			results = data.results;
			showResults = Boolean(data.showResults);
			started = guesses.length > 0 || currentGuess.length > 0;
			return true;
		} catch (err) {
			console.warn("Unable to restore the saved Verityle game.", err);
			localStorage.removeItem(STORAGE_KEY);
			return false;
		}
	}

	function emojiFor(state) {
		if (state === "correct") return "\uD83D\uDFE9";
		if (state === "present") return "\uD83D\uDFE8";
		return "\u2B1B";
	}

	function emojiRows(rows) {
		return rows.map(function (row) {
			return row.map(emojiFor).join("");
		});
	}

	function shareText() {
		var solved = isSolved();
		var grid = emojiRows(results).join("\n");
		return (
			"Verityle " +
			(solved ? guesses.length : "X") +
			"/" +
			MAX_GUESSES +
			" \n" +
			new Date().toLocaleDateString() +
			"\n" +
			grid +
			"\n\nPlay Verityle at " +
			location.origin
		);
	}

	function buildBoard() {
		boardEl.innerHTML = "";
		boardEl.style.setProperty("--cols", String(LENGTH));
		for (var t = 0; t < MAX_GUESSES; t++) {
			var values =
				guesses[t] || (t === guesses.length ? currentGuess : []);
			var states = results[t];
			var row = document.createElement("div");
			row.className = "row";
			row.setAttribute("aria-label", "Guess row");
			for (var c = 0; c < LENGTH; c++) {
				var tile = document.createElement("div");
				tile.className = "tile";
				if (states && states[c]) {
					tile.className += " tile--" + states[c];
				}
				if (values[c] !== undefined) {
					var img = document.createElement("img");
					img.src = getImages()[values[c]];
					img.alt = "";
					tile.appendChild(img);
				}
				row.appendChild(tile);
			}
			boardEl.appendChild(row);
		}
	}

	function buildChoices() {
		choicesEl.innerHTML = "";
		var names = getNames();
		var images = getImages();
		var sounds = getSounds();
		for (var i = 0; i < names.length; i++) {
			(function (i, name) {
				var btn = document.createElement("button");
				btn.type = "button";
				btn.className = "choice";
				btn.setAttribute("aria-label", "Add " + name);
				btn.disabled = isOver() || currentGuess.length >= LENGTH;

				var img = document.createElement("img");
				img.src = images[i];
				img.alt = "";
				btn.appendChild(img);

				var label = document.createElement("p");
				label.textContent = name;
				btn.appendChild(label);

				btn.addEventListener("click", function () {
					var audio = new Audio(sounds[i]);
					audio.play().catch(function (err) {
						console.warn("Unable to play the " + name + " sound.", err);
					});
					addChar(i);
				});

				choicesEl.appendChild(btn);
			})(i, names[i]);
		}
	}

	function buildVerityToggles() {
		veritiesEl.innerHTML = "";
		for (var i = 0; i < ALL_NAMES.length; i++) {
			(function (i) {
				var btn = document.createElement("button");
				btn.type = "button";
				btn.className = "verity-toggle";
				btn.setAttribute("data-index", String(i));
				btn.setAttribute("aria-pressed", ACTIVE.indexOf(i) !== -1 ? "true" : "false");

				var img = document.createElement("img");
				img.src = ALL_IMAGES[i];
				img.alt = "";
				btn.appendChild(img);

				var label = document.createElement("span");
				label.textContent = ALL_NAMES[i];
				btn.appendChild(label);

				btn.addEventListener("click", function () {
					toggleColor(i);
				});

				veritiesEl.appendChild(btn);
			})(i);
		}
	}

	function render() {
		buildBoard();

		var locked = isOver() || currentGuess.length >= LENGTH;
		Array.prototype.forEach.call(choicesEl.children, function (btn) {
			btn.disabled = locked;
		});

		backspaceBtn.disabled = currentGuess.length === 0 || isOver();
		submitBtn.disabled = currentGuess.length !== LENGTH || isOver();

		var solved = isSolved();
		titleEl.textContent = solved
			? "You solved it! \uD83D\uDE02\uD83D\uDE02\uD83D\uDE02\uD83D\uDE02"
			: "No you got it all wrong \uD83E\uDD40\uD83D\uDE2D";
		shareEl.textContent = shareText();
		copyBtn.textContent = copied ? "COPIED" : "COPY RESULTS";
		modalEl.hidden = !showResults;
		updateSettingsUI();
	}

	function addChar(i) {
		if (isOver() || currentGuess.length >= LENGTH) return;
		started = true;
		currentGuess.push(i);
		save();
		render();
	}

	function toggleColor(i) {
		if (settingsLocked()) {
			updateSettingsUI();
			return;
		}
		var pos = ACTIVE.indexOf(i);
		if (pos === -1) {
			ACTIVE.push(i);
			ACTIVE.sort(function (a, b) {
				return a - b;
			});
		} else {
			if (ACTIVE.length <= 1) {
				updateSettingsUI();
				return;
			}
			ACTIVE.splice(pos, 1);
		}
		saveSettings();
		clearRound();
		target = randomTarget();
		save();
		buildChoices();
		render();
	}

	function backspace() {
		if (isOver()) return;
		currentGuess.pop();
		save();
		render();
	}

	function submit() {
		if (currentGuess.length !== LENGTH || isOver()) return;
		started = true;
		var verdict = evaluate(currentGuess, target);
		guesses.push(currentGuess.slice());
		results.push(verdict);
		currentGuess = [];
		if (isSolved()) {
			var key = configKey();
			var prev = bestScores[key];
			if (!prev || guesses.length < prev.score) {
				bestScores[key] = {
					score: guesses.length,
					result: results.map(function (row) {
						return row.slice();
					})
				};
				saveSettings();
			}
		}
		if (isSolved() || guesses.length >= MAX_GUESSES) {
			showResults = true;
		}
		save();
		render();
	}

	function clearRound() {
		currentGuess = [];
		guesses = [];
		results = [];
		showResults = false;
		started = false;
		copied = false;
	}

	function newGame() {
		target = randomTarget();
		clearRound();
		save();
		render();
	}

	function saveSettings() {
		try {
			localStorage.setItem(
				SETTINGS_KEY,
				JSON.stringify({
					rows: MAX_GUESSES,
					cols: LENGTH,
					colors: ACTIVE,
					bestScores: bestScores
				})
			);
		} catch (err) {
			console.warn("Unable to save Verityle settings.", err);
		}
	}

	function normalizeColors(value) {
		if (!Array.isArray(value)) return null;
		var seen = {};
		var out = [];
		for (var i = 0; i < value.length; i++) {
			var n = Math.floor(Number(value[i]));
			if (n >= 0 && n < ALL_NAMES.length && !seen[n]) {
				seen[n] = true;
				out.push(n);
			}
		}
		out.sort(function (a, b) {
			return a - b;
		});
		return out.length ? out : null;
	}

	function upgradeKey(key) {
		var parts = key.split("x");
		if (parts.length === 2) {
			var r = Math.floor(Number(parts[0]));
			var v = Math.floor(Number(parts[1]));
			if (r >= 1 && v >= 1 && v <= ALL_NAMES.length) {
				var colors = [];
				for (var i = 0; i < v; i++) colors.push(i);
				return r + "x8x" + colors.join("");
			}
		}
		return key;
	}

	function loadSettings() {
		var raw = null;
		try {
			raw = localStorage.getItem(SETTINGS_KEY);
		} catch (err) {
			raw = null;
		}
		if (!raw) return;
		try {
			var data = JSON.parse(raw);
			if (data && typeof data === "object") {
				if (typeof data.rows === "number") {
					var r = Math.floor(data.rows);
					if (r >= 1 && r <= 6) MAX_GUESSES = r;
				}
				if (typeof data.cols === "number") {
					var c = Math.floor(data.cols);
					if (c >= 1 && c <= 8) LENGTH = c;
				}
				var colors = normalizeColors(data.colors);
				if (!colors && typeof data.verities === "number") {
					var v = Math.floor(data.verities);
					if (v >= 1 && v <= ALL_NAMES.length) {
						colors = [];
						for (var i = 0; i < v; i++) colors.push(i);
					}
				}
				if (colors) ACTIVE = colors;

				bestScores = {};
				if (data.bestScores && typeof data.bestScores === "object") {
					Object.keys(data.bestScores).forEach(function (k) {
						var entry = data.bestScores[k];
						if (
							entry &&
							typeof entry.score === "number" &&
							Array.isArray(entry.result) &&
							entry.result.every(function (row) {
								return (
									Array.isArray(row) &&
									row.every(function (s) {
										return (
											s === "correct" ||
											s === "present" ||
											s === "absent"
										);
									})
								);
							})
						) {
							bestScores[upgradeKey(k)] = {
								score: Math.floor(entry.score),
								result: entry.result
							};
						}
					});
				} else if (typeof data.bestScore === "number") {
					bestScores[configKey()] = {
						score: Math.floor(data.bestScore),
						result: Array.isArray(data.bestResult) ? data.bestResult : []
					};
				}
			}
		} catch (err) {
			console.warn("Unable to load Verityle settings.", err);
		}
	}

	function updateSettingsUI() {
		rowsSlider.value = String(MAX_GUESSES);
		rowsValue.textContent = String(MAX_GUESSES);
		colsSlider.value = String(LENGTH);
		colsValue.textContent = String(LENGTH);

		var locked = settingsLocked();
		rowsSlider.disabled = locked;
		colsSlider.disabled = locked;
		rowsSlider.parentNode.classList.toggle("setting--locked", locked);
		colsSlider.parentNode.classList.toggle("setting--locked", locked);

		if (veritiesEl.parentNode && veritiesEl.parentNode.classList) {
			veritiesEl.parentNode.classList.toggle("setting--locked", locked);
		}
		Array.prototype.forEach.call(veritiesEl.children, function (btn) {
			var i = Number(btn.getAttribute("data-index"));
			var on = ACTIVE.indexOf(i) !== -1;
			btn.setAttribute("aria-pressed", on ? "true" : "false");
			btn.disabled = locked || (on && ACTIVE.length <= 1);
		});

		bestScoreEl.textContent = "";
		var best = getBest();
		if (!best) {
			bestScoreEl.textContent = "-";
		} else {
			var num = document.createElement("div");
			num.className = "best-num";
			num.textContent = best.score + "/" + MAX_GUESSES;
			bestScoreEl.appendChild(num);
			if (best.result && best.result.length) {
				var em = document.createElement("div");
				em.className = "best-emoji";
				em.textContent = emojiRows(best.result).join("\n");
				bestScoreEl.appendChild(em);
			}
		}
	}

	backspaceBtn.addEventListener("click", backspace);
	submitBtn.addEventListener("click", submit);
	newGameBtn.addEventListener("click", newGame);
	closeBtn.addEventListener("click", function () {
		showResults = false;
		save();
		render();
	});
	copyBtn.addEventListener("click", function () {
		navigator.clipboard.writeText(shareText()).then(function () {
			copied = true;
			render();
		});
	});

	rowsSlider.addEventListener("input", function () {
		if (settingsLocked()) {
			updateSettingsUI();
			return;
		}
		var v = Math.min(6, Math.max(1, Math.floor(Number(rowsSlider.value) || 6)));
		if (v === MAX_GUESSES) {
			updateSettingsUI();
			return;
		}
		MAX_GUESSES = v;
		saveSettings();
		clearRound();
		save();
		render();
	});

	colsSlider.addEventListener("input", function () {
		if (settingsLocked()) {
			updateSettingsUI();
			return;
		}
		var v = Math.min(8, Math.max(1, Math.floor(Number(colsSlider.value) || 8)));
		if (v === LENGTH) {
			updateSettingsUI();
			return;
		}
		LENGTH = v;
		saveSettings();
		clearRound();
		target = randomTarget();
		save();
		render();
	});

	resetStatsBtn.addEventListener("click", function () {
		bestScores = {};
		saveSettings();
		updateSettingsUI();
	});

	window.addEventListener("keydown", function (e) {
		if (e.key === "Backspace") {
			backspace();
		} else if (e.key === "Enter") {
			submit();
		} else {
			var n = Number(e.key) - 1;
			if (n >= 0 && n < getNames().length) addChar(n);
		}
	});

	loadSettings();
	buildVerityToggles();
	updateSettingsUI();
	if (!restore()) {
		target = randomTarget();
	}
	buildChoices();
	render();
})();
