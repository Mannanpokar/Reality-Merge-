document.addEventListener("DOMContentLoaded", function() {
    // Prevent back navigation
    window.history.pushState(null, '', window.location.href);
    window.addEventListener('popstate', function(e) {
        window.history.pushState(null, '', window.location.href);
        e.preventDefault();
    });

    // Add loading screen
    const loadingScreen = document.createElement('div');
    loadingScreen.className = 'loading-screen show';
    loadingScreen.innerHTML = `
        <div class="loading-spinner"></div>
        <div class="loading-text">Loading...</div>
    `;
    document.body.appendChild(loadingScreen);

    // Check if user is logged in
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    if (!isLoggedIn) {
        showLoading();
        window.location.href = 'login.html';
        return;
    }

    const userName = localStorage.getItem('userName');
    const userEmail = localStorage.getItem('userEmail');
    const profileIcon = document.getElementById("profilePic");
    const profileNameElem = document.getElementById("storedProfileName");

    // Update profile info
    if (userName) {
        document.querySelector('#storedProfileName').textContent = userName;
        document.querySelector('#profileAvatar').textContent = userName.charAt(0).toUpperCase();
        document.querySelector('#profileIcon').textContent = userName.charAt(0).toUpperCase();
    }

    if (userEmail) {
        document.querySelector('#storedProfileEmail').textContent = userEmail;
    }

    // Handle logout (update this section)
    const logoutBtn = document.querySelector('.profileMenuItem[href="login.html"]');
    logoutBtn.addEventListener('click', function(e) {
        e.preventDefault();
        if (confirm('Are you sure you want to sign out?')) {
            showLoading();
            localStorage.clear();
            window.location.replace('login.html');
        }
    });

    // Update Try Now button click handler to use the correct selector
    document.querySelector('#tryNowBtn').addEventListener('click', function(e) {
        e.preventDefault();
        handleTryNowClick();
    });

    // Add profile dropdown functionality
    const profileContainer = document.querySelector('.profileContainer');
    const profileDropdown = document.querySelector('.profileDropdown');

    profileContainer.addEventListener('click', function(e) {
        e.stopPropagation();
        profileDropdown.style.display = profileDropdown.style.display === 'block' ? 'none' : 'block';
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', function() {
        profileDropdown.style.display = 'none';
    });

    // Profile Menu Actions - Only keep help support
    const helpSupport = document.querySelector('.profileMenuItem[data-action="helpSupport"]');

    helpSupport.addEventListener('click', function(e) {
        e.preventDefault();
        const modal = createModal('Help & Support', `
            <div class="help-support">
                <div class="help-section">
                    <h4>Frequently Asked Questions</h4>
                    <div class="faq-item">
                        <h5>How do I get started?</h5>
                        <p>Click the "Try Now" button to start using our AI-powered decision making tools.</p>
                    </div>
                    <div class="faq-item">
                        <h5>Need more help?</h5>
                        <p>Fill out the form below to send us an email directly.</p>
                    </div>
                </div>
                <form class="support-form" onsubmit="return openSupportEmail(event)">
                    <input type="text" id="supportSubject" placeholder="Subject" required>
                    <textarea id="supportMessage" placeholder="Describe your issue" required></textarea>
                    <button type="submit" class="contact-support-btn">Send via Email Client</button>
                </form>
            </div>
        `);
        document.body.appendChild(modal);
    });

    // Hide loading when page is ready
    window.addEventListener('load', function() {
        setTimeout(hideLoading, 500);
    });

    // Show landing page on load
    const landingPage = document.querySelector('.landing-page');
    landingPage.style.display = 'flex';
    
    // Add Intersection Observer for scroll animations
    const sections = document.querySelectorAll('.section');
    
    const sectionObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('section-visible');
                // Add specific animations based on section type
                if (entry.target.classList.contains('homeSection')) {
                    entry.target.classList.add('slide-up');
                } else if (entry.target.classList.contains('featuresSection')) {
                    entry.target.classList.add('slide-right');
                } else if (entry.target.classList.contains('aboutUsSection')) {
                    entry.target.classList.add('fade-in');
                } else if (entry.target.classList.contains('teamSection')) {
                    entry.target.classList.add('scale-in');
                } else if (entry.target.classList.contains('contactUsSection')) {
                    entry.target.classList.add('slide-up-fade');
                }
            }
        });
    }, {
        threshold: 0.2
    });

    sections.forEach(section => {
        section.classList.add('section-hidden');
        sectionObserver.observe(section);
    });

    initSectionAnimations();
});

function showLoading() {
    document.querySelector('.loading-screen').classList.add('show');
}

function hideLoading() {
    document.querySelector('.loading-screen').classList.remove('show');
}

// Helper function to create modals
function createModal(title, content) {
    const modal = document.createElement('div');
    modal.className = 'profile-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>${title}</h3>
                <button class="close-modal">&times;</button>
            </div>
            <div class="modal-body">
                ${content}
            </div>
        </div>
    `;

    modal.querySelector('.close-modal').onclick = () => modal.remove();
    return modal;
}

// Activity logger
function logActivity(description) {
    const activities = JSON.parse(localStorage.getItem('activityLog') || '[]');
    activities.unshift({
        time: new Date().toISOString(),
        description,
        type: 'user_action'
    });
    localStorage.setItem('activityLog', JSON.stringify(activities.slice(0, 50))); // Keep last 50 activities
}

// Add notification function if not exists
function showNotification(message, type) {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// Email client handler for contact form
function openEmailClient(event) {
    event.preventDefault();
    
    const email = document.getElementById('userEmail').value;
    const name = document.getElementById('userName').value;
    const message = document.getElementById('userMessage').value;
    
    const mailtoLink = `mailto:realitymergeofficial@gmail.com?subject=Contact from ${name}&body=From: ${name}%0D%0AEmail: ${email}%0D%0A%0D%0AMessage:%0D%0A${encodeURIComponent(message)}`;
    
    window.location.href = mailtoLink;
    return false;
}

// Support email handler
function openSupportEmail(event) {
    event.preventDefault();
    
    const subject = document.getElementById('supportSubject').value;
    const message = document.getElementById('supportMessage').value;
    const userEmail = localStorage.getItem('userEmail');
    const userName = localStorage.getItem('userName');
    
    const mailtoLink = `mailto:realitymergeofficial@gmail.com?subject=Support Request: ${encodeURIComponent(subject)}&body=From: ${userName}%0D%0AEmail: ${userEmail}%0D%0A%0D%0A${encodeURIComponent(message)}`;
    
    window.location.href = mailtoLink;
    
    // Close the modal after opening email client
    document.querySelector('.profile-modal').remove();
    return false;
}

// Add user session check
document.addEventListener('DOMContentLoaded', function() {
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    if (!isLoggedIn) {
        window.location.href = 'login.html';
        return;
    }

    // Initialize profile
    initializeProfile();
    setupProfileListeners();
});

function initializeProfile() {
    const userName = localStorage.getItem('userName');
    const userEmail = localStorage.getItem('userEmail');
    const profileIcon = document.getElementById('profileIcon');
    const profileAvatar = document.getElementById('profileAvatar');
    const profileName = document.getElementById('storedProfileName');
    const profileEmail = document.getElementById('storedProfileEmail');

    if (userName) {
        const initial = userName.charAt(0).toUpperCase();
        profileIcon.textContent = initial;
        profileAvatar.textContent = initial;
        profileName.textContent = userName;
    }

    if (userEmail) {
        profileEmail.textContent = userEmail;
    }
}

// Update profile dropdown functionality
function setupProfileListeners() {
    const profileContainer = document.querySelector('.profileContainer');
    const profileDropdown = document.querySelector('.profileDropdown');
    const helpSupport = document.querySelector('.profileMenuItem[data-action="helpSupport"]');
    const logoutBtn = document.querySelector('.profileMenuItem[href="login.html"]');

    // Toggle dropdown with animation
    profileContainer.addEventListener('click', function(e) {
        e.stopPropagation();
        if (profileDropdown.classList.contains('show')) {
            hideProfileDropdown();
        } else {
            showProfileDropdown();
        }
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', function(e) {
        if (!profileContainer.contains(e.target)) {
            hideProfileDropdown();
        }
    });

    // Handle logout
    logoutBtn.addEventListener('click', function(e) {
        e.preventDefault();
        if (confirm('Are you sure you want to log out?')) {
            localStorage.clear();
            window.location.href = 'login.html';
        }
    });
}

function showProfileDropdown() {
    const dropdown = document.querySelector('.profileDropdown');
    dropdown.style.display = 'block';
    // Force reflow
    dropdown.offsetHeight;
    dropdown.classList.add('show');
}

function hideProfileDropdown() {
    const dropdown = document.querySelector('.profileDropdown');
    dropdown.classList.remove('show');
    // Wait for animation to complete before hiding
    setTimeout(() => {
        if (!dropdown.classList.contains('show')) {
            dropdown.style.display = 'none';
        }
    }, 300);
}

// Add this function for the landing page
function scrollToContent() {
    const landingPage = document.querySelector('.landing-page');
    landingPage.classList.add('hide');
    
    // Scroll to home section
    document.querySelector('#home').scrollIntoView({ 
        behavior: 'smooth' 
    });
    
    // Remove landing page after animation
    setTimeout(() => {
        landingPage.style.display = 'none';
    }, 500);
}

// Prevent back navigation
window.addEventListener('popstate', function() {
    window.history.pushState(null, '', window.location.href);
});

// Update handleSignOut function
function handleSignOut() {
    if (confirm('Are you sure you want to sign out?')) {
        showLoading();
        localStorage.clear();
        window.location.replace('login.html');
    }
}

// Enhanced Section Animations
function initSectionAnimations() {
    const animatedElements = document.querySelectorAll('.section');
    
    const observerOptions = {
        threshold: 0.2,
        rootMargin: '-50px'
    };

    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Reset animations
                entry.target.style.animation = 'none';
                entry.target.offsetHeight; // Force reflow
                entry.target.style.animation = null;
                
                // Add visible class
                entry.target.classList.add('section-visible');
                
                // Animate children with stagger
                const items = entry.target.querySelectorAll('.animate-item');
                items.forEach((item, index) => {
                    item.style.animationDelay = `${0.2 + (index * 0.1)}s`;
                    item.classList.add('show');
                });
            } else {
                // Reset when out of view
                entry.target.classList.remove('section-visible');
                const items = entry.target.querySelectorAll('.animate-item');
                items.forEach(item => {
                    item.classList.remove('show');
                });
            }
        });
    }, observerOptions);

    animatedElements.forEach(element => {
        prepareSection(element);
        sectionObserver.observe(element);
    });
}

function prepareSection(section) {
    // Add animate-item class to elements that should animate
    const elementsToAnimate = section.querySelectorAll(
        'h1, h2, h3, p, .memberCard, .featuresCardBox, .homeCard, .aboutUsCard'
    );
    
    elementsToAnimate.forEach(element => {
        element.classList.add('animate-item');
    });
}

function animateChildren(section) {
    const items = section.querySelectorAll('.animate-item');
    items.forEach((item, index) => {
        setTimeout(() => {
            item.classList.add('show');
        }, 200 * index); // Progressive delay for each element
    });
}

// Initialize animations when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initSectionAnimations();
});

// Add scroll-based parallax effect
function addParallaxEffect() {
    window.addEventListener('scroll', () => {
        const sections = document.querySelectorAll('.section');
        sections.forEach(section => {
            const distance = window.scrollY - section.offsetTop;
            if (Math.abs(distance) < window.innerHeight) {
                const elements = section.querySelectorAll('.animate-item');
                elements.forEach(element => {
                    const speed = 0.2;
                    element.style.transform = `translateY(${distance * speed}px)`;
                });
            }
        });
    });
}

// Initialize parallax effect
addParallaxEffect();

function handleTryNowClick() {
    const loadingScreen = document.createElement('div');
    loadingScreen.className = 'loading-screen';
    loadingScreen.innerHTML = `
        <div class="loading-content">
            <div class="loading-logo">
                <img src="images/logo.png" alt="Reality Merge Logo">
                <div class="loader-ring"></div>
                <div class="loader-ring-inner"></div>
            </div>
            <div class="loading-text">Initializing Reality Merge</div>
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

    // Progress bar animation with Reality Merge specific messages
    const progressBar = loadingScreen.querySelector('.progress-bar');
    const loadingText = loadingScreen.querySelector('.loading-text');
    const messages = [
        "Merging Reality with AI",
        "Preparing Reality Engines",
        "Synchronizing Decision Models",
        "Calibrating Reality Core",
        "Reality Merge Ready"
    ];
    
    let progress = 0;
    const progressInterval = setInterval(() => {
        progress += 1;
        progressBar.style.width = `${progress}%`;
        
        if (progress % 20 === 0) {
            loadingText.textContent = messages[Math.floor(progress / 20)];
        }
        
        if (progress >= 100) {
            clearInterval(progressInterval);
            setTimeout(() => {
                window.location.href = 'RealityMergeChatbot.html';
            }, 500);
        }
    }, 50);
}


// Counter Animation for Statistics
const counts = document.querySelectorAll('.statNumber');
let hasAnimated = false;
window.addEventListener('scroll', () => {
  const statsSection = document.getElementById('statistics');
  if (statsSection && !hasAnimated) {
    const rect = statsSection.getBoundingClientRect();
    if (rect.top < window.innerHeight) {
      hasAnimated = true;
      counts.forEach(counter => {
        const updateCount = () => {
          const target = +counter.getAttribute('data-target');
          const count = +counter.innerText;
          const increment = target / 200;
          if (count < target) {
            counter.innerText = Math.ceil(count + increment);
            setTimeout(updateCount, 10);
          } else {
            counter.innerText = target;
          }
        };
        updateCount();
      });
    }
  }
});

