// Get DOM Elements
const container = document.getElementById('container');
const registerBtn = document.getElementById('register');
const loginBtn = document.getElementById('login');
const signupForm = document.getElementById('signup-form');
const signinForm = document.getElementById('signin-form');

const signupError = document.getElementById('signup-error');
const signinError = document.getElementById('signin-error');

const forgotLink = document.getElementById('forgot-link');
const forgotModal = document.getElementById('forgotPasswordModal');
const forgotEmailInput = document.getElementById('forgot-email');
const forgotSchoolInput = document.getElementById('forgot-school');
const newPasswordInput = document.getElementById('new-password');
const resetPasswordBtn = document.getElementById('reset-password-btn');
const forgotError = document.getElementById('forgot-error');
const modalClose = document.querySelector('.modal .close');

const notification = document.getElementById('notification');

// Regular Expressions for Validation
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_\-+=[\]{};':"\\|,.<>/?]).{8,32}$/;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Toast Notification Function
function showNotification(message, type) {
  notification.textContent = message;
  notification.className = type;
  notification.style.opacity = 1;
  setTimeout(() => { notification.style.opacity = 0; }, 3000);
}

// Function to Re-trigger Toggle Panel Animations
function reTriggerToggleAnimation() {
  const panels = document.querySelectorAll('.toggle-panel');
  panels.forEach(panel => {
    panel.style.animation = 'none';
    setTimeout(() => { panel.style.animation = 'slideIn 0.6s'; }, 10);
  });
}

// Update loading screen HTML
const loadingScreen = document.createElement('div');
loadingScreen.className = 'loading-screen';
loadingScreen.innerHTML = `
    <div class="loading-content">
        <div class="loading-logo">
            <img src="images/logo.png" alt="Reality Merge Logo">
        </div>
        <div class="loading-text">Initializing Reality Merge</div>
        <div class="loading-progress">
            <div class="progress-bar"></div>
        </div>
    </div>
`;
document.body.appendChild(loadingScreen);

function showLoading(context = 'landing') {
    const loadingScreen = document.createElement('div');
    loadingScreen.className = 'loading-screen';
    
    const messages = context === 'chatbot' ? [
        "Initializing Reality Merge AI",
        "Connecting to Neural Networks",
        "Calibrating Decision Engines",
        "Preparing AI Assistant",
        "Almost Ready..."
    ] : [
        "Welcome to Reality Merge",
        "Preparing Your Experience",
        "Loading Interface",
        "Synchronizing Data",
        "Almost There..."
    ];

    loadingScreen.innerHTML = `
        <div class="loading-content">
            <div class="loading-logo">
                <img src="images/logo.png" alt="Reality Merge Logo">
                <div class="loader-ring"></div>
                <div class="loader-ring-inner"></div>
            </div>
            <div class="loading-text">${messages[0]}</div>
            <div class="loading-progress">
                <div class="progress-bar"></div>
            </div>
        </div>
        <div class="loading-particles"></div>
    `;
    document.body.appendChild(loadingScreen);

    // Force reflow and show loading screen
    loadingScreen.offsetHeight;
    loadingScreen.classList.add('active');

    // Add particles
    const particles = loadingScreen.querySelector('.loading-particles');
    for (let i = 0; i < 50; i++) {
        const particle = document.createElement('div');
        particle.className = 'loading-particle';
        particle.style.left = `${Math.random() * 100}%`;
        particle.style.top = `${Math.random() * 100}%`;
        particle.style.animationDuration = `${2 + Math.random() * 3}s`;
        particle.style.animationDelay = `${Math.random()}s`;
        particles.appendChild(particle);
    }

    // Progress bar and message updates
    const progressBar = loadingScreen.querySelector('.progress-bar');
    const loadingText = loadingScreen.querySelector('.loading-text');
    let progress = 0;
    
    const progressInterval = setInterval(() => {
        progress += 1;
        progressBar.style.width = `${progress}%`;
        
        if (progress % 20 === 0) {
            loadingText.textContent = messages[Math.floor(progress / 20)];
        }
        
        if (progress >= 100) {
            clearInterval(progressInterval);
            // Navigation is now handled by the sign-in logic
        }
    }, 50);
}

function hideLoading() {
    loadingScreen.classList.remove('active');
    loadingScreen.querySelector('.progress-bar').style.width = '0%';
}

// Toggle Forms
registerBtn.addEventListener('click', () => {
  container.classList.add("active");
  signupError.textContent = "";
  reTriggerToggleAnimation();
});
loginBtn.addEventListener('click', () => {
  container.classList.remove("active");
  signinError.textContent = "";
  reTriggerToggleAnimation();
});

// Handle Sign-Up Form Submit
signupForm.addEventListener('submit', async function(e) {
  e.preventDefault();
  const textInputs = signupForm.querySelectorAll('input[type="text"]');
  const name = textInputs[0].value.trim();
  const schoolName = textInputs[1].value.trim().toLowerCase();
  const email = signupForm.querySelector('input[type="email"]').value.trim().toLowerCase();
  const password = document.getElementById('signup-password').value;
  signupError.textContent = "";
  
  if (!emailRegex.test(email)) {
    signupError.textContent = "Please enter a valid email address.";
    return;
  }
  if (!passwordRegex.test(password)) {
    signupError.textContent = "Password must be 8-32 characters with a number, uppercase, lowercase, and special character.";
    return;
  }
  if (!name || !email || !password || !schoolName) {
    signupError.textContent = "All fields must be filled out.";
    return;
  }
  
  try {
    const res = await fetch('http://localhost:3000/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, schoolName })
    });
    const data = await res.json();
    if (!res.ok) {
      signupError.textContent = data.error;
    } else {
      showNotification(data.message, "success");
      // Pre-fill sign-in email
      const signInEmailInput = signinForm.querySelector('input[type="email"]');
      signInEmailInput.value = email;
      container.classList.remove("active");
      reTriggerToggleAnimation();
    }
  } catch (err) {
    signupError.textContent = "Server error. Please try again later.";
  }
});

// Add input event listeners to clear errors when user types
signinForm.querySelector('input[type="email"]').addEventListener('input', () => {
    signinError.textContent = '';
});

signinForm.querySelector('input[type="password"]').addEventListener('input', () => {
    signinError.textContent = '';
});

// Handle Sign-In Form Submit
signinForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    signinError.textContent = "";
    
    const email = signinForm.querySelector('input[type="email"]').value.trim().toLowerCase();
    const password = document.getElementById('signin-password').value;
    
    if (!email || !password) {
        signinError.textContent = "Please fill in all fields";
        showNotification("Please fill in all fields", "error");
        return;
    }
    
    try {
        const res = await fetch('http://localhost:3000/api/signin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await res.json();
        
        if (!res.ok) {
            signinError.textContent = data.error;
            showNotification(data.error, "error");
            return;
        }

        // Only proceed with loading and navigation if authentication was successful
        if (data.success) {
            // Store user data
            localStorage.setItem('userId', data.userId);
            localStorage.setItem('userEmail', email);
            localStorage.setItem('userName', data.name);
            localStorage.setItem('userSchool', data.schoolName);
            localStorage.setItem('isLoggedIn', 'true');
            
            // Show loading screen and navigate
            showLoading('landing');
            
            // Add a delay before navigation to show loading animation
            setTimeout(() => {
                window.location.href = 'RealityMerge.html';
            }, 2000);
        } else {
            signinError.textContent = "Authentication failed";
            showNotification("Authentication failed", "error");
        }
        
    } catch (err) {
        signinError.textContent = "Server error. Please try again later.";
        showNotification("Server error. Please try again later.", "error");
        if (document.querySelector('.loading-screen')) {
            document.querySelector('.loading-screen').remove();
        }
    }
});

// Forgot Password Modal - Pre-fill email if exists
forgotLink.addEventListener('click', function(e) {
  e.preventDefault();
  const signInEmailInput = signinForm.querySelector('input[type="email"]');
  forgotEmailInput.value = signInEmailInput.value || "";
  forgotSchoolInput.value = "";
  newPasswordInput.value = "";
  forgotError.textContent = "";
  forgotModal.style.display = "block";
});

modalClose.addEventListener('click', () => {
  forgotModal.style.display = "none";
});

window.addEventListener('click', function(event) {
  if (event.target == forgotModal) {
    forgotModal.style.display = "none";
  }
});

// Handle Reset Password in Modal
resetPasswordBtn.addEventListener('click', async function() {
    forgotError.textContent = "";
    const email = forgotEmailInput.value.trim().toLowerCase();
    const school = forgotSchoolInput.value.trim().toLowerCase();
    const newPassword = newPasswordInput.value;
    
    // Validate inputs
    if (!email || !school || !newPassword) {
        forgotError.textContent = "All fields are required.";
        return;
    }
    
    if (!emailRegex.test(email)) {
        forgotError.textContent = "Please enter a valid email address.";
        return;
    }
    
    if (!passwordRegex.test(newPassword)) {
        forgotError.textContent = "Password must be 8-32 characters with a number, uppercase, lowercase, and special character.";
        return;
    }

    // Show loading state
    resetPasswordBtn.disabled = true;
    resetPasswordBtn.textContent = 'Resetting...';
    
    try {
        const res = await fetch('http://localhost:3000/api/reset-password', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: email,
                schoolName: school,
                newPassword: newPassword
            })
        });
        
        const data = await res.json();
        
        if (!res.ok) {
            throw new Error(data.error || 'Failed to reset password');
        }
        
        // Success handling
        showNotification('Password reset successful!', 'success');
        forgotModal.style.display = "none";
        const signInEmailInput = signinForm.querySelector('input[type="email"]');
        signInEmailInput.value = email;
        
    } catch (err) {
        forgotError.textContent = err.message || "Server error. Please try again later.";
    } finally {
        // Reset button state
        resetPasswordBtn.disabled = false;
        resetPasswordBtn.textContent = 'Reset Password';
    }
});

// Toggle Password Visibility
function togglePassword(fieldId, iconElement) {
  const passwordField = document.getElementById(fieldId);
  if (passwordField.type === "password") {
    passwordField.type = "text";
    iconElement.innerHTML = '<i class="fa fa-eye"></i>';
  } else {
    passwordField.type = "password";
    iconElement.innerHTML = '<i class="fa fa-eye-slash"></i>';
  }
}

// Toggle Password Visibility for Forgot Password
function toggleForgotPassword(iconElement) {
    const passwordField = document.getElementById('new-password');
    if (passwordField.type === "password") {
        passwordField.type = "text";
        iconElement.innerHTML = '<i class="fa fa-eye"></i>';
    } else {
        passwordField.type = "password";
        iconElement.innerHTML = '<i class="fa fa-eye-slash"></i>';
    }
}

document.getElementById('signOut').addEventListener('click', function() {
    if (confirm('Are you sure you want to sign out?')) {
        showLoading();
        localStorage.clear();
        window.location.href = 'login.html';
    }
});

// Handle page load
window.addEventListener('load', function() {
    // Check if user is logged in on protected pages
    if (window.location.pathname.includes('RealityMerge.html')) {
        if (!localStorage.getItem('isLoggedIn')) {
            window.location.href = 'login.html';
        }
    }
});
window.addEventListener('beforeunload', showLoading);
