// ⚠️ 請確認這串網址為你最新的 Google Apps Script 部署 /exec 網址
const GAS_API_URL =
	"https://script.google.com/macros/s/AKfycbxyRuyOtBBK4Sw9CUPozxlswl-zOlC3cW_Vqz6sjRA80Ae7J_e13vKra-YQ12vlO2jHyg/exec";

const MAX_PHOTOS = 10;
const MAX_PHOTO_MB = 10;

let state = {
	mode: "問題反映",
	step: 1,
	category: "",
	time: "皆可",
	photos: [],
};

// 自動向 GAS 後端抓取 Google Drive「Asset」資料夾內的大頭照並快取
(function loadAvatarFromDrive() {
	const imgEl = document.getElementById("hero-avatar");
	const cached = localStorage.getItem("bonnie_avatar_cache");
	if (cached) imgEl.src = cached;

	fetch(GAS_API_URL + "?action=getAvatar")
		.then((res) => res.json())
		.then((data) => {
			if (data && data.avatar) {
				imgEl.src = data.avatar;
				localStorage.setItem("bonnie_avatar_cache", data.avatar);
			}
		})
		.catch(() => console.log("大頭照載入使用預設圖示"));
})();

document.querySelectorAll(".service-card-btn").forEach((card) => {
	card.addEventListener("mousemove", (e) => {
		const rect = card.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const y = e.clientY - rect.top;
		card.style.setProperty("--mx", `${x}px`);
		card.style.setProperty("--my", `${y}px`);
		const rotateX = ((y - rect.height / 2) / rect.height) * -6;
		const rotateY = ((x - rect.width / 2) / rect.width) * 6;
		card.style.transform = `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-3px)`;
	});
	card.addEventListener("mouseleave", () => {
		card.style.transform =
			"perspective(800px) rotateX(0deg) rotateY(0deg) translateY(0px)";
	});
});

function handleCardClick(e, mode) {
	const card = e.currentTarget;
	const rect = card.getBoundingClientRect();
	const ripple = document.createElement("span");
	const size = Math.max(rect.width, rect.height);
	ripple.style.width = ripple.style.height = `${size}px`;
	ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
	ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
	ripple.className = "ripple-span";
	card.appendChild(ripple);
	setTimeout(() => {
		ripple.remove();
		startWizard(mode);
	}, 220);
}

function startWizard(mode) {
	state.mode = mode;
	const isSurvey = mode === "會勘申請";
	document.getElementById("mode-badge").innerText = mode;
	document.getElementById("contact-label").innerHTML =
		(isSurvey ? "會勘聯絡人" : "聯絡人") +
		' <span class="req-tag">必填</span>';
	document.getElementById("sum-name-key").innerText = isSurvey
		? "會勘聯絡人"
		: "聯絡人";
	document.getElementById("survey-notice").style.display = isSurvey
		? "block"
		: "none";

	const now = new Date();
	const y = now.getFullYear();
	const m = String(now.getMonth() + 1).padStart(2, "0");
	const d = String(now.getDate()).padStart(2, "0");
	const hh = String(now.getHours()).padStart(2, "0");
	const mm = String(now.getMinutes()).padStart(2, "0");
	const ss = String(now.getSeconds()).padStart(2, "0");
	document.getElementById("in-date").value =
		`${y}/${m}/${d} ${hh}:${mm}:${ss}`;

	document.getElementById("home-view").style.display = "none";
	document.getElementById("success-view").style.display = "none";
	document.getElementById("wizard-view").style.display = "block";
	goStep(1, true);
}

function selectPill(group, btn) {
	const container = group === "category" ? "category-pills" : "time-pills";
	document
		.querySelectorAll(`#${container} .pill-btn`)
		.forEach((b) => b.classList.remove("selected"));
	btn.classList.add("selected");
	state[group] = btn.innerText;
}

function updateCount() {
	document.getElementById("char-num").innerText =
		document.getElementById("in-content").value.length;
}

function handlePhotos(input) {
	const files = Array.from(input.files);
	if (state.photos.length + files.length > MAX_PHOTOS) {
		alert(`現場照片最多只能上傳 ${MAX_PHOTOS} 張喔！`);
		input.value = "";
		return;
	}
	files.forEach((file) => {
		if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
			alert(`照片 ${file.name} 超過 ${MAX_PHOTO_MB}MB，請重新選擇`);
			return;
		}
		compressImage(file, function (compressedBase64) {
			if (state.photos.length < MAX_PHOTOS) {
				state.photos.push({ data: compressedBase64 });
				renderPreviews();
			}
		});
	});
	input.value = "";
}

function compressImage(file, callback) {
	const reader = new FileReader();
	reader.onload = function (e) {
		const img = new Image();
		img.onload = function () {
			const canvas = document.createElement("canvas");
			const MAX_W = 900;
			let w = img.width,
				h = img.height;
			if (w > MAX_W) {
				h = Math.round(h * (MAX_W / w));
				w = MAX_W;
			}
			canvas.width = w;
			canvas.height = h;
			canvas.getContext("2d").drawImage(img, 0, 0, w, h);
			callback(canvas.toDataURL("image/jpeg", 0.72));
		};
		img.src = e.target.result;
	};
	reader.readAsDataURL(file);
}

function renderPreviews() {
	const list = document.getElementById("preview-list");
	document.getElementById("photo-count").innerText = state.photos.length;
	list.innerHTML = "";
	state.photos.forEach((p, idx) => {
		list.innerHTML += `
      <div class="preview-item">
        <img src="${p.data}">
        <button type="button" class="remove-photo" onclick="removePhoto(${idx})">×</button>
      </div>`;
	});
}

function removePhoto(idx) {
	state.photos.splice(idx, 1);
	renderPreviews();
}

function prevStep() {
	if (state.step === 1) {
		resetToHome();
	} else {
		goStep(state.step - 1, true);
	}
}

function goStep(target, skipValidate = false) {
	if (!skipValidate) {
		if (target === 2) {
			if (!state.category) {
				alert("請選擇「問題類別」");
				return;
			}
			if (!document.getElementById("in-location").value.trim()) {
				alert("請填寫「發生地點」");
				return;
			}
		}
		if (target === 3) {
			if (!document.getElementById("in-content").value.trim()) {
				alert("請填寫「問題內容」");
				return;
			}
		}
		if (target === 4) {
			if (!document.getElementById("in-name").value.trim()) {
				alert("請填寫「聯絡人」");
				return;
			}
			if (!document.getElementById("in-phone").value.trim()) {
				alert("請填寫「聯絡人電話」");
				return;
			}
			fillSummary();
		}
	}

	state.step = target;
	for (let i = 1; i <= 4; i++) {
		document.getElementById(`step-${i}`).style.display =
			i === target ? "block" : "none";
		document
			.getElementById(`node-${i}`)
			.classList.toggle("active", i <= target);
	}
	document.getElementById("nav-back-btn").innerText =
		target === 1 ? "‹ 返回首頁" : "‹ 上一步";
	document
		.querySelector(".main-surface")
		.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function fillSummary() {
	document.getElementById("sum-date").innerText =
		document.getElementById("in-date").value;
	document.getElementById("sum-mode").innerText = state.mode;
	document.getElementById("sum-cat").innerText = state.category;
	document.getElementById("sum-loc").innerText = document
		.getElementById("in-location")
		.value.trim();
	document.getElementById("sum-content").innerText = document
		.getElementById("in-content")
		.value.trim();
	document.getElementById("sum-photos").innerText =
		state.photos.length > 0
			? `已附加 ${state.photos.length} 張照片`
			: "未附照片";
	document.getElementById("sum-name").innerText = document
		.getElementById("in-name")
		.value.trim();
	document.getElementById("sum-phone").innerText = document
		.getElementById("in-phone")
		.value.trim();
	document.getElementById("sum-time").innerText = state.time;
}

function playCheckmarkAnimation() {
	const box = document.getElementById("checkmark-box");
	box.innerHTML = `
    <svg class="checkmark-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52">
      <circle class="checkmark-circle" cx="26" cy="26" r="24" fill="none"/>
      <path class="checkmark-check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8"/>
    </svg>`;
}

function submitFinal() {
	if (!document.getElementById("agree-check").checked) {
		alert("請先勾選同意資料使用說明！");
		return;
	}

	const btn = document.getElementById("final-submit-btn");
	btn.disabled = true;
	btn.innerText = "正在上傳資料與產生案件編號，請稍候...";

	const payload = {
		applyDate: document.getElementById("in-date").value,
		serviceType: state.mode,
		category: state.category,
		location: document.getElementById("in-location").value.trim(),
		content: document.getElementById("in-content").value.trim(),
		photos: state.photos,
		contactName: document.getElementById("in-name").value.trim(),
		phone: document.getElementById("in-phone").value.trim(),
		contactTime: state.time,
	};

	fetch(GAS_API_URL, {
		method: "POST",
		headers: { "Content-Type": "text/plain;charset=utf-8" },
		body: JSON.stringify(payload),
	})
		.then((response) => response.json())
		.then((res) => {
			btn.disabled = false;
			btn.innerText = "確認送出案件 ✓";
			if (res.success) {
				document.getElementById("wizard-view").style.display = "none";
				document.getElementById("success-view").style.display = "block";
				document.getElementById("res-case-id").innerText = res.caseId;
				playCheckmarkAnimation();
				document
					.querySelector(".main-surface")
					.scrollIntoView({ behavior: "smooth", block: "nearest" });
			} else {
				alert(res.message || "送出發生錯誤，請稍後再試");
			}
		})
		.catch((err) => {
			btn.disabled = false;
			btn.innerText = "確認送出案件 ✓";
			alert("網路連線異常或送出失敗：" + err);
		});
}

function resetToHome() {
	state = {
		mode: "問題反映",
		step: 1,
		category: "",
		time: "皆可",
		photos: [],
	};
	document
		.querySelectorAll("#category-pills .pill-btn")
		.forEach((b) => b.classList.remove("selected"));
	document.querySelectorAll("#time-pills .pill-btn").forEach((b) => {
		b.classList.toggle("selected", b.innerText === "皆可");
	});
	document.getElementById("in-location").value = "";
	document.getElementById("in-content").value = "";
	document.getElementById("char-num").innerText = "0";
	document.getElementById("photo-count").innerText = "0";
	document.getElementById("preview-list").innerHTML = "";
	document.getElementById("in-name").value = "";
	document.getElementById("in-phone").value = "";
	document.getElementById("agree-check").checked = false;

	document.getElementById("success-view").style.display = "none";
	document.getElementById("wizard-view").style.display = "none";
	document.getElementById("home-view").style.display = "block";
	window.scrollTo({ top: 0, behavior: "smooth" });
}

let toastTimer = null;
function showToast(msg, duration = 2800, isInfo = false) {
	const toast = document.getElementById("custom-toast");
	const iconEl = toast.querySelector(".toast-check");
	iconEl.innerText = isInfo ? "i" : "✓";
	iconEl.classList.toggle("info-mode", isInfo);
	document.getElementById("toast-msg").innerHTML = msg;
	toast.classList.add("show");
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => {
		toast.classList.remove("show");
	}, duration);
}

function showPrivacyToast() {
	showToast(
		'<div style="color:#fde047;font-weight:900;margin-bottom:2px;">🔒 個資保護與使用說明</div>' +
			"本表單收集之姓名、聯絡電話與案件資訊，僅供嘉義縣議員詹琬蓁服務處聯繫及處理選民服務案件使用，絕不對外公開或作其他用途。",
		4500,
		true,
	);
}

function copyShareUrl() {
	const cleanUrl = window.location.origin + window.location.pathname;
	navigator.clipboard.writeText(cleanUrl).then(() => {
		showToast(
			"已複製服務處網址，可直接貼到 LINE 分享給鄉親！",
			2800,
			false,
		);
	});
}

(function initParticles() {
	const canvas = document.getElementById("bg-particles");
	const ctx = canvas.getContext("2d");
	let w,
		h,
		pts = [];
	function resize() {
		w = canvas.width = window.innerWidth;
		h = canvas.height = window.innerHeight;
	}
	window.addEventListener("resize", resize);
	resize();

	const count = Math.min(36, Math.floor((w * h) / 28000));
	for (let i = 0; i < count; i++) {
		pts.push({
			x: Math.random() * w,
			y: Math.random() * h,
			vx: (Math.random() - 0.5) * 0.45,
			vy: (Math.random() - 0.5) * 0.45,
			r: Math.random() * 2 + 1.2,
		});
	}

	function animate() {
		ctx.clearRect(0, 0, w, h);
		for (let i = 0; i < pts.length; i++) {
			let p = pts[i];
			p.x += p.vx;
			p.y += p.vy;
			if (p.x < 0 || p.x > w) p.vx *= -1;
			if (p.y < 0 || p.y > h) p.vy *= -1;

			ctx.beginPath();
			ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
			ctx.fillStyle = "rgba(30, 98, 208, 0.25)";
			ctx.fill();

			for (let j = i + 1; j < pts.length; j++) {
				let p2 = pts[j];
				let dist = Math.hypot(p.x - p2.x, p.y - p2.y);
				if (dist < 130) {
					ctx.beginPath();
					ctx.moveTo(p.x, p.y);
					ctx.lineTo(p2.x, p2.y);
					ctx.strokeStyle = `rgba(30, 98, 208, ${(1 - dist / 130) * 0.14})`;
					ctx.lineWidth = 1;
					ctx.stroke();
				}
			}
		}
		requestAnimationFrame(animate);
	}
	animate();
})();
