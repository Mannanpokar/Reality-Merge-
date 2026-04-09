let scene, camera, renderer, model, mixer;
const clock = new THREE.Clock();
let currentAnimation = null;
let isSpeaking = false;

// Add animation states and parameters
let animations = {
    idle: null,
    talking: null,
    wave: null,
    nod: null,
    blink: null
};

let animationState = {
    isBlinking: true,
    isBreathing: true,
    isWaving: true,
    isNodding: true,
    mouthOpenness: 0,
    eyebrowPosition: 0,
    emotionIntensity: 0
};

// Add GSAP for smooth transitions
const gsap = window.gsap;

// Add GSAP script to HTML first
const gsapScript = document.createElement('script');
gsapScript.src = "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.2/gsap.min.js";
document.head.appendChild(gsapScript);

// Add new state variables
let welcomeMessage = null;
let initialMessageShown = false;

// Wait for GSAP to load before initializing
gsapScript.onload = () => {
    function initModel() {
        // Setup scene
        scene = new THREE.Scene();
        scene.background = null;

        // Update camera position for better view
        camera = new THREE.PerspectiveCamera(45, 400 / 500, 0.1, 1000);
        camera.position.set(0, 0.5, 4); // Adjusted camera position
        camera.lookAt(0, 0, 0);

        // Setup renderer with smaller size
        const canvas = document.getElementById('3d-canvas');
        renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            preserveDrawingBuffer: true
        });
        renderer.setSize(250, 300); // Match container size
        renderer.setClearColor(0x000000, 0);
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1;

        // Better lighting setup
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
        scene.add(ambientLight);

        const frontLight = new THREE.DirectionalLight(0xffffff, 1);
        frontLight.position.set(0, 2, 4);
        scene.add(frontLight);

        const backLight = new THREE.DirectionalLight(0xffffff, 0.5);
        backLight.position.set(0, 2, -4);
        scene.add(backLight);

        // Try loading relatively first (if running on a real web server)
        const relativeUrl = 'Models/avatarmodel.glb';
        const absoluteUrl = 'http://localhost:8000/Models/avatarmodel.glb';

        console.log('Attempting to load model...');

        // Function to attempt loading
        const attemptLoad = (url) => {
            return loadModel(url).catch(err => {
                console.warn(`Failed to load from ${url}:`, err);
                throw err;
            });
        };

        // Try relative first, if it fails (like on file:// protocol), try python server
        attemptLoad(relativeUrl)
            .then(() => console.log('Successfully loaded 3D model relatively!'))
            .catch(() => {
                console.log('Falling back to python server (localhost:8000)...');
                return attemptLoad(absoluteUrl);
            })
            .then(() => {
                if(model) console.log('Successfully loaded 3D model via localhost!');
            })
            .catch(error => {
                console.error('All model loading attempts failed. Creating fallback.', error);
                
                // Alert the user they need to run the python server if they are on a file:// origin
                if(window.location.protocol === 'file:') {
                    const errMsg = document.createElement('div');
                    errMsg.style.position = 'absolute';
                    errMsg.style.bottom = '20px';
                    errMsg.style.left = '50%';
                    errMsg.style.transform = 'translateX(-50%)';
                    errMsg.style.color = '#ff4444';
                    errMsg.style.fontSize = '12px';
                    errMsg.style.fontFamily = 'Inter, sans-serif';
                    errMsg.style.background = 'rgba(0,0,0,0.8)';
                    errMsg.style.padding = '10px 20px';
                    errMsg.style.borderRadius = '20px';
                    errMsg.innerHTML = "To view the 3D model, please start the Python server: <br><code>python server.py</code>";
                    document.getElementById('model-container').appendChild(errMsg);
                }
                
                createFallbackModel();
            });

        // Add chat input listener for model position
        document.querySelector('.chat-input').addEventListener('input', handleChatInput);

        // Position model on right side initially
        const modelContainer = document.getElementById('model-container');
        if (modelContainer) {
            // Only set renderer properties
            renderer.setSize(400, 500);
            renderer.setClearColor(0x000000, 0);
        }

        // Add chat input listener
        document.querySelector('.chat-input').addEventListener('input', handleEnhancedChatInput);

        // Add draggable functionality
        let isDragging = false;
        let currentX;
        let currentY;
        let initialX;
        let initialY;
        let xOffset = 0;
        let yOffset = 0;

        modelContainer.addEventListener('mousedown', dragStart);
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', dragEnd);

        function dragStart(e) {
            initialX = e.clientX - xOffset;
            initialY = e.clientY - yOffset;

            if (e.target === modelContainer) {
                isDragging = true;
                modelContainer.classList.add('dragging');
            }
        }

        function drag(e) {
            if (isDragging) {
                e.preventDefault();
                
                currentX = e.clientX - initialX;
                currentY = e.clientY - initialY;

                xOffset = currentX;
                yOffset = currentY;

                setTranslate(currentX, currentY, modelContainer);
            }
        }

        function dragEnd(e) {
            initialX = currentX;
            initialY = currentY;

            isDragging = false;
            modelContainer.classList.remove('dragging');
        }

        function setTranslate(xPos, yPos, el) {
            // Keep model within window bounds
            const maxX = window.innerWidth - el.offsetWidth;
            const maxY = window.innerHeight - el.offsetHeight;
            
            xPos = Math.min(Math.max(0, xPos), maxX);
            yPos = Math.min(Math.max(0, yPos), maxY);
            
            el.style.transform = `translate3d(${xPos}px, ${yPos}px, 0)`;
        }

        // Add double click to reset position
        modelContainer.addEventListener('dblclick', () => {
            xOffset = 0;
            yOffset = 0;
            gsap.to(modelContainer, {
                x: 0,
                y: 0,
                duration: 0.5,
                ease: 'power2.out'
            });
        });

        // Create initial welcome message
        createWelcomeMessage(modelContainer);
    }

    function loadModel(url) {
        return new Promise((resolve, reject) => {
            const loader = new THREE.GLTFLoader();
            loader.load(
                url,
                (gltf) => {
                    model = gltf.scene;
                    
                    // Debug log to check animations
                    console.log('Loaded animations:', gltf.animations);
                    
                    // Auto-center and scale model
                    const box = new THREE.Box3().setFromObject(model);
                    const center = box.getCenter(new THREE.Vector3());
                    const size = box.getSize(new THREE.Vector3());
                    
                    const maxDim = Math.max(size.x, size.y, size.z);
                    const scale = 2 / maxDim;
                    
                    model.position.copy(center).multiplyScalar(-1);
                    model.scale.multiplyScalar(scale);
                    
                    // Start model off-screen to the right
                    model.position.set(5, 0, 0);
                    model.rotation.y = -Math.PI / 4;

                    scene.add(model);

                    // Setup animations if they exist
                    if (gltf.animations && gltf.animations.length > 0) {
                        console.log('Setting up animations...');
                        mixer = new THREE.AnimationMixer(model);
                        
                        // Store animations by name
                        animations = {
                            idle: null,
                            talking: null,
                            wave: null,
                            nod: null,
                            blink: null
                        };

                        // Map animations to their respective slots
                        gltf.animations.forEach(anim => {
                            console.log('Processing animation:', anim.name);
                            if (anim.name.toLowerCase().includes('idle')) {
                                animations.idle = anim;
                            } else if (anim.name.toLowerCase().includes('talk')) {
                                animations.talking = anim;
                            } else if (anim.name.toLowerCase().includes('wave')) {
                                animations.wave = anim;
                            } else if (anim.name.toLowerCase().includes('nod')) {
                                animations.nod = anim;
                            } else if (anim.name.toLowerCase().includes('blink')) {
                                animations.blink = anim;
                            }
                        });

                        // Start idle animation if available
                        if (animations.idle) {
                            console.log('Playing idle animation');
                            const idleAction = mixer.clipAction(animations.idle);
                            idleAction.play();
                        }
                    } else {
                        console.log('No animations found in model');
                    }

                    // Animate model sliding in
                    gsap.to(model.position, {
                        x: 0,
                        duration: 1,
                        ease: "power2.out"
                    });

                    gsap.to(model.rotation, {
                        y: 0,
                        duration: 1,
                        ease: "power2.out"
                    });

                    // Setup other components
                    setupFacialExpressions();
                    setupLighting();
                    setupAnimations();

                    // Setup OrbitControls
                    const controls = new THREE.OrbitControls(camera, renderer.domElement);
                    controls.enableDamping = true;
                    controls.dampingFactor = 0.05;
                    controls.minDistance = 2;
                    controls.maxDistance = 4;
                    controls.minPolarAngle = Math.PI / 2.5;
                    controls.maxPolarAngle = Math.PI / 1.5;
                    controls.minAzimuthAngle = -Math.PI / 4;
                    controls.maxAzimuthAngle = Math.PI / 4;
                    controls.enablePan = false;
                    controls.target.set(0, 0, 0);
                    controls.update();

                    animate();
                    resolve();
                },
                (progress) => {
                    const percentComplete = progress.total ? 
                        Math.min(100, (progress.loaded / progress.total * 100)) : 0;
                    console.log(`Loading: ${percentComplete.toFixed(2)}%`);
                },
                (error) => {
                    console.error('Model loading failed:', error);
                    console.log('Attempted URL:', url);
                    reject(error);
                }
            );
        });
    }

    // Add new animation states
    let animationStates = {
        idle: {
            active: false,
            intensity: 0
        },
        listening: {
            active: false,
            intensity: 0
        },
        speaking: {
            active: false,
            intensity: 0
        },
        thinking: {
            active: false,
            intensity: 0
        },
        greeting: {
            active: false,
            intensity: 0
        },
        error: {
            active: false,
            intensity: 0
        }
    };

    function setupAnimations() {
        if (!model || !mixer) return;

        // Setup continuous idle animation
        gsap.to(model.position, {
            y: '+=0.05',
            duration: 2,
            yoyo: true,
            repeat: -1,
            ease: 'power1.inOut'
        });

        // Add subtle rotation
        gsap.to(model.rotation, {
            y: '+=0.1',
            duration: 3,
            yoyo: true,
            repeat: -1,
            ease: 'power1.inOut'
        });

        // Setup blinking
        setInterval(() => {
            if (!animationStates.speaking.active) {
                blink();
            }
        }, 3000 + Math.random() * 2000);
    }

    // Add animation functions
    function blink() {
        if (!model) return;
        
        gsap.to(model.scale, {
            y: 0.95,
            duration: 0.1,
            yoyo: true,
            repeat: 1,
            ease: 'power1.inOut'
        });
    }

    function startListening() {
        if (!model) return;
        animationStates.listening.active = true;

        // Perk up animation
        gsap.to(model.rotation, {
            x: '+=0.1',
            duration: 0.5,
            ease: 'back.out'
        });

        // Add glow effect
        const glowIntensity = { value: 0 };
        gsap.to(glowIntensity, {
            value: 1,
            duration: 0.5,
            onUpdate: () => {
                updateLighting(glowIntensity.value);
            }
        });
    }

    function stopListening() {
        if (!model) return;
        animationStates.listening.active = false;

        // Return to normal position
        gsap.to(model.rotation, {
            x: 0,
            duration: 0.5,
            ease: 'power2.out'
        });

        // Fade glow
        const glowIntensity = { value: 1 };
        gsap.to(glowIntensity, {
            value: 0,
            duration: 0.5,
            onUpdate: () => {
                updateLighting(glowIntensity.value);
            }
        });
    }

    function startSpeaking() {
        if (!model) return;
        animationStates.speaking.active = true;

        // Add speaking animation
        const speakingLoop = gsap.timeline({ repeat: -1 });
        speakingLoop.to(model.scale, {
            y: '+=0.02',
            duration: 0.2,
            yoyo: true,
            repeat: 1,
            ease: 'power1.inOut'
        });

        // Store timeline for stopping later
        model.userData.speakingAnimation = speakingLoop;
    }

    function stopSpeaking() {
        if (!model) return;
        animationStates.speaking.active = false;

        // Kill speaking animation
        if (model.userData.speakingAnimation) {
            model.userData.speakingAnimation.kill();
        }

        // Reset scale
        gsap.to(model.scale, {
            y: 1,
            duration: 0.3,
            ease: 'power2.out'
        });
    }

    function showThinking() {
        if (!model) return;
        animationStates.thinking.active = true;

        // Add thinking animation
        const thinkingLoop = gsap.timeline({ repeat: -1 });
        thinkingLoop.to(model.rotation, {
            z: '+=0.1',
            duration: 1,
            ease: 'power1.inOut',
            yoyo: true
        });

        // Store timeline for stopping later
        model.userData.thinkingAnimation = thinkingLoop;
    }

    function stopThinking() {
        if (!model) return;
        animationStates.thinking.active = false;

        // Kill thinking animation
        if (model.userData.thinkingAnimation) {
            model.userData.thinkingAnimation.kill();
        }

        // Reset rotation
        gsap.to(model.rotation, {
            z: 0,
            duration: 0.5,
            ease: 'power2.out'
        });
    }

    function showGreeting() {
        if (!model) return;
        animationStates.greeting.active = true;

        // Wave animation
        const greetingTimeline = gsap.timeline();
        greetingTimeline
            .to(model.rotation, {
                y: '+=0.3',
                duration: 0.5,
                ease: 'power2.out'
            })
            .to(model.rotation, {
                y: '-=0.6',
                duration: 1,
                ease: 'power1.inOut',
                repeat: 1,
                yoyo: true
            })
            .to(model.rotation, {
                y: 0,
                duration: 0.5,
                ease: 'power2.inOut',
                onComplete: () => {
                    animationStates.greeting.active = false;
                }
            });
    }

    function showError() {
        if (!model) return;
        animationStates.error.active = true;

        // Error animation
        const errorTimeline = gsap.timeline({
            onComplete: () => {
                animationStates.error.active = false;
            }
        });

        errorTimeline
            .to(model.rotation, {
                z: '+=0.2',
                duration: 0.1,
                ease: 'power1.inOut'
            })
            .to(model.rotation, {
                z: '-=0.4',
                duration: 0.2,
                ease: 'power1.inOut'
            })
            .to(model.rotation, {
                z: 0,
                duration: 0.2,
                ease: 'power2.out'
            });

        // Add red glow
        const glowIntensity = { value: 0 };
        gsap.to(glowIntensity, {
            value: 1,
            duration: 0.2,
            yoyo: true,
            repeat: 1,
            onUpdate: () => {
                updateLighting(glowIntensity.value, '#ff4444');
            }
        });
    }

    function setupFacialExpressions() {
        if (model.morphTargetDictionary) {
            // Setup morph targets for facial expressions
            const morphTargets = model.morphTargetDictionary;
            const morphInfluences = model.morphTargetInfluences;

            window.updateExpression = (emotion, intensity) => {
                gsap.to(animationState, {
                    emotionIntensity: intensity,
                    duration: 0.3,
                    ease: "power2.out",
                    onUpdate: () => {
                        // Update morph targets based on emotion
                        if (morphTargets.smile) morphInfluences[morphTargets.smile] = intensity;
                        if (morphTargets.eyebrows) morphInfluences[morphTargets.eyebrows] = intensity;
                    }
                });
            };
        }
    }

    function setupLighting() {
        // Add dynamic lighting
        const glowLight = new THREE.PointLight(0x3ABEF9, 1, 10);
        glowLight.position.set(0, 1, 2);
        scene.add(glowLight);

        // Reactive lighting
        window.updateLighting = (intensity) => {
            gsap.to(glowLight, {
                intensity: 1 + intensity,
                duration: 0.3,
                ease: "power2.out"
            });
        };
    }

    function createFallbackModel() {
        // Create a simple sphere as fallback
        const geometry = new THREE.SphereGeometry(1, 32, 32);
        const material = new THREE.MeshPhongMaterial({ 
            color: 0x3ABEF9,
            transparent: true,
            opacity: 0.8
        });
        model = new THREE.Mesh(geometry, material);
        scene.add(model);
        animate();
    }

    function animate() {
        requestAnimationFrame(animate);

        // Update the mixer on each frame
        if (mixer) {
            const delta = clock.getDelta();
            mixer.update(delta);
        }

        if (model) {
            // Basic idle animation
            const time = Date.now() * 0.0002;
            model.position.y += Math.sin(time) * 0.0001;
        }

        renderer.render(scene, camera);
    }

    // Speech synthesis setup
    const speechSynthesis = window.speechSynthesis;
    let currentVoice = null;

    // Initialize speech synthesis
    speechSynthesis.onvoiceschanged = () => {
        const voices = speechSynthesis.getVoices();
        currentVoice = voices.find(voice => voice.lang === 'en-US') || voices[0];
    };

    // Update speech recognition setup with better performance
    const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1; // Reduce alternatives for faster response
    recognition.lang = navigator.language || 'en-US';

    // Add these configurations for better performance
    recognition.speechRecognitionList = [recognition.lang];
    recognition.interimResults = true;

    // Handle microphone permission
    async function requestMicrophonePermission() {
        try {
            await navigator.mediaDevices.getUserMedia({ audio: true });
            return true;
        } catch (error) {
            console.error('Microphone permission error:', error);
            alert('Please allow microphone access to use voice input.');
            return false;
        }
    }

    let isListening = false;
    let transcriptBuffer = '';

    recognition.onstart = () => {
        console.log('Voice recognition started');
        isListening = true;
        document.getElementById('mic-button').classList.add('active');
        document.getElementById('mic-button').style.animation = 'pulse 1.5s infinite';
    };

    // Improved result handling
    recognition.onresult = (event) => {
        const results = Array.from(event.results);
        const lastResult = results[results.length - 1];
        const transcript = lastResult[0].transcript;
        
        const chatInput = document.querySelector('.chat-input');
        chatInput.value = transcript;
        transcriptBuffer = transcript;

        // Visual feedback
        chatInput.style.backgroundColor = 'rgba(58, 190, 249, 0.1)';
        setTimeout(() => {
            chatInput.style.backgroundColor = '';
        }, 200);
    };

    // Improved end handling
    recognition.onend = () => {
        if (isListening) {
            recognition.start();
        } else {
            document.getElementById('mic-button').classList.remove('active');
            document.getElementById('mic-button').style.animation = '';
        }
    };

    // Better error handling
    recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
            alert('Microphone access is required for voice input.');
        } else if (event.error === 'no-speech') {
            // Just restart if no speech detected
            if (isListening) {
                recognition.stop();
                setTimeout(() => recognition.start(), 100);
            }
        }
        isListening = false;
        document.getElementById('mic-button').classList.remove('active');
        document.getElementById('mic-button').style.animation = '';
    };

    // Update mic button handler with permission check
    document.getElementById('mic-button').addEventListener('click', async () => {
        try {
            if (!isListening) {
                const hasPermission = await requestMicrophonePermission();
                if (!hasPermission) return;

                isListening = true;
                transcriptBuffer = '';
                recognition.start();
                document.getElementById('mic-button').classList.add('active');
                document.getElementById('mic-button').style.animation = 'pulse 1.5s infinite';
            } else {
                isListening = false;
                recognition.stop();
                document.getElementById('mic-button').classList.remove('active');
                document.getElementById('mic-button').style.animation = '';
                
                if (transcriptBuffer) {
                    showTranscriptConfirmation(transcriptBuffer);
                }
            }
        } catch (error) {
            console.error('Speech recognition error:', error);
            isListening = false;
            document.getElementById('mic-button').classList.remove('active');
            document.getElementById('mic-button').style.animation = '';
        }
    });

    // Add pulsing animation for active mic
    const style = document.createElement('style');
    style.textContent = `
        @keyframes pulse {
            0% { transform: scale(1); }
            50% { transform: scale(1.1); background: rgba(58, 190, 249, 0.8); }
            100% { transform: scale(1); }
        }
    `;
    document.head.appendChild(style);

    // Speak function for AI responses
    function speakText(text) {
        if (!currentVoice) return;
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = currentVoice;
        utterance.rate = 1;
        utterance.pitch = 1;
        
        // Setup audio analysis for lip sync
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 32;
        
        utterance.onstart = () => {
            window.toggleSpeaking(true);
            document.getElementById('speak-toggle').classList.add('active');
            performGesture(Math.random() > 0.5 ? 'nod' : 'wave');
            updateLighting(0.5);
        };
        
        utterance.onend = () => {
            window.toggleSpeaking(false);
            document.getElementById('speak-toggle').classList.remove('active');
            updateLighting(0);
        };
        
        speechSynthesis.speak(utterance);
    }

    // Helper function for audio analysis
    function getAudioVolume() {
        if (!speechSynthesis.speaking) return 0;
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(dataArray);
        return dataArray.reduce((a, b) => a + b) / dataArray.length / 255;
    }

    // Add speech toggle
    let speechEnabled = true;
    document.getElementById('speak-toggle').addEventListener('click', () => {
        speechEnabled = !speechEnabled;
        document.getElementById('speak-toggle').classList.toggle('active');
        
        if (!speechEnabled) {
            speechSynthesis.cancel();
            window.toggleSpeaking(false);
        }
    });

    // Export speak function for chat responses
    window.speakAIResponse = (text) => {
        if (speechEnabled) {
            speakText(text);
        }
    };

    // Handle window resize
    window.addEventListener('resize', () => {
        camera.aspect = 250 / 300; // Match new dimensions
        camera.updateProjectionMatrix();
        renderer.setSize(250, 300);
    });

    // Initialize when document is loaded
    document.addEventListener('DOMContentLoaded', initModel);

    // Add UI feedback for speech input
    function showTranscriptConfirmation(text) {
        const chatInput = document.querySelector('.chat-input');
        const sendButton = document.querySelector('.sendButton');
        
        // Create floating confirmation UI
        const confirmUI = document.createElement('div');
        confirmUI.className = 'transcript-confirm';
        confirmUI.innerHTML = `
            <div class="transcript-text">${text}</div>
            <div class="transcript-actions">
                <button class="confirm-send">Send</button>
                <button class="confirm-edit">Edit</button>
                <button class="confirm-clear">Clear</button>
            </div>
        `;
        
        // Add to DOM
        document.querySelector('.chat-container').appendChild(confirmUI);
        
        // Add event listeners
        confirmUI.querySelector('.confirm-send').onclick = () => {
            sendButton.click();
            confirmUI.remove();
        };
        
        confirmUI.querySelector('.confirm-edit').onclick = () => {
            chatInput.focus();
            confirmUI.remove();
        };
        
        confirmUI.querySelector('.confirm-clear').onclick = () => {
            chatInput.value = '';
            confirmUI.remove();
        };
        
        // Auto-remove after 5 seconds if no action
        setTimeout(() => confirmUI.remove(), 5000);
    }

    // Update mic button handler
    document.getElementById('mic-button').addEventListener('click', () => {
        if (!isListening) {
            isListening = true;
            transcriptBuffer = '';
            recognition.start();
            document.getElementById('mic-button').classList.add('active');
            document.getElementById('mic-button').style.animation = 'pulse 1.5s infinite';
        } else {
            isListening = false;
            recognition.stop();
            document.getElementById('mic-button').classList.remove('active');
            document.getElementById('mic-button').style.animation = '';
            
            // Show confirmation if we have text
            if (transcriptBuffer) {
                showTranscriptConfirmation(transcriptBuffer);
            }
        }
    });

    // Add reactive gestures
    function performGesture(type) {
        if (!mixer || !animations) return;
        
        switch(type) {
            case 'wave':
                if (animations.wave && !animationState.isWaving) {
                    animationState.isWaving = true;
                    const waveAction = mixer.clipAction(animations.wave);
                    waveAction.setLoop(THREE.LoopOnce);
                    waveAction.clampWhenFinished = true;
                    waveAction.play();
                    
                    setTimeout(() => {
                        waveAction.crossFadeTo(mixer.clipAction(animations.idle), 0.5).play();
                        animationState.isWaving = false;
                    }, 2000);
                }
                break;
                
            case 'nod':
                if (animations.nod && !animationState.isNodding) {
                    animationState.isNodding = true;
                    const nodAction = mixer.clipAction(animations.nod);
                    nodAction.setLoop(THREE.LoopOnce);
                    nodAction.clampWhenFinished = true;
                    nodAction.play();
                    
                    setTimeout(() => {
                        nodAction.crossFadeTo(mixer.clipAction(animations.idle), 0.5).play();
                        animationState.isNodding = false;
                    }, 1000);
                }
                break;
                
            case 'blink':
                if (animations.blink && !animationState.isBlinking) {
                    animationState.isBlinking = true;
                    const blinkAction = mixer.clipAction(animations.blink);
                    blinkAction.setLoop(THREE.LoopOnce);
                    blinkAction.clampWhenFinished = true;
                    blinkAction.play();
                    
                    setTimeout(() => {
                        blinkAction.crossFadeTo(mixer.clipAction(animations.idle), 0.2).play();
                        animationState.isBlinking = false;
                    }, 200);
                }
                break;
        }
    }

    // Export gesture functions
    window.performGesture = performGesture;
    window.updateExpression = (emotion, intensity) => {}; // Will be set up when model loads
    window.updateLighting = (intensity) => {}; // Will be set up when model loads

    function handleChatInput(event) {
        const modelContainer = document.getElementById('model-container');
        if (!modelContainer || !window.gsap) return;
        
        if (welcomeMessage && event.key === 'Enter' && !event.shiftKey) {
            gsap.to(welcomeMessage, {
                opacity: 0,
                x: 20,
                duration: 0.3,
                ease: "power2.in",
                onComplete: () => {
                    welcomeMessage.remove();
                    welcomeMessage = null;
                }
            });
        }
    }

    function resetModelPosition() {
        const modelContainer = document.getElementById('model-container');
        if (!modelContainer) return;

        // Reset container position without creating greeting
        modelContainer.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
        modelContainer.style.right = '-3%';
        modelContainer.style.left = 'auto'; // Reset left position
        modelContainer.style.top = '50%';
        modelContainer.style.transform = 'translateY(-50%)';

        // Reset model rotation
        if (model) {
            gsap.to(model.rotation, {
                y: -Math.PI / 4,
                duration: 0.6,
                ease: "power2.inOut"
            });
        } else {
            // If no model, still show greeting
            createWelcomeMessage();
        }
    }

    // Update window.startNewChat function
    window.startNewChat = function() {
        if (isProcessingInput) {
            if (window.currentApiController) {
                window.currentApiController.abort();
            }
            isProcessingInput = false;
            enableInput();
            removeLoadingMessage('loading-' + Date.now());
        }

        // Remove existing greeting message if any
        const existingGreeting = document.querySelector('.model-message.greeting');
        if (existingGreeting) {
            gsap.to(existingGreeting, {
                opacity: 0,
                x: 20,
                duration: 0.3,
                ease: "power2.in",
                onComplete: () => existingGreeting.remove()
            });
        }

        // Reset model position (this will trigger new greeting message)
        resetModelPosition();
        
        // Reset chat container
        const chatBubbles = document.querySelector('.chat-bubbles-container');
        const chatInput = document.querySelector('.chat-input');
        const title = document.querySelector('.title');
        const bgOverlay = document.querySelector('.bg-overlay');
        
        chatBubbles.innerHTML = '';
        chatInput.value = '';
        title.classList.remove('title-animate');
        chatInput.classList.remove('chat-input-animate');
        bgOverlay.classList.remove('show');
        
        // Focus the input
        chatInput.focus();
    };

    // Add new function to handle model loading with animation
    function loadNewModel() {
        const modelPath = '/Models/avatarmodel.glb';
        const fullUrl = `http://localhost:8000${modelPath}`;
        
        loadModel(fullUrl).then(() => {
            if (model) {
                // Start with model slightly off-screen
                model.position.set(0, 0, -2);
                model.rotation.set(0, -Math.PI / 6, 0);
                
                // Animate model into view
                gsap.to(model.position, {
                    x: 0,
                    y: 0,
                    z: 0,
                    duration: 0.6,
                    ease: "power2.out"
                });
                
                // Start idle animation
                if (mixer && animations.idle) {
                    const idleAction = mixer.clipAction(animations.idle);
                    idleAction.reset().play();
                }
            }
        }).catch(error => {
            console.error('Failed to load new model:', error);
            createFallbackModel();
        });
    }

    function showLoadingMessage() {
        const modelContainer = document.getElementById('model-container');
        const loadingMessage = document.createElement('div');
        loadingMessage.className = 'model-message thinking'; // Add thinking class
        loadingMessage.innerHTML = `Thinking<div class="loading-dots">
            <span></span><span></span><span></span>
        </div>`;
        
        // Remove any existing message
        const existingMessage = modelContainer.querySelector('.model-message');
        if (existingMessage) existingMessage.remove();
        
        modelContainer.appendChild(loadingMessage);
        return loadingMessage.id = 'loading-' + Date.now();
    }

    function handleEnhancedChatInput(event) {
        const modelContainer = document.getElementById('model-container');
        const hasText = event.target.value.length > 0;

        if (hasText && welcomeMessage) {
            // Only hide welcome message when typing
            gsap.to(welcomeMessage, {
                opacity: 0,
                y: -10,
                duration: 0.3,
                ease: "power2.in",
                onComplete: () => {
                    welcomeMessage.remove();
                    welcomeMessage = null;
                }
            });
        }
        // Remove model centering when typing
    }

    function handleChatSubmit() {
        const modelContainer = document.getElementById('model-container');
        if (!modelContainer) return;

        // Center model with custom position
        modelContainer.style.transition = 'all 0.6s ease-in-out';
        modelContainer.style.right = 'auto';
        modelContainer.style.left = '35%';
        modelContainer.style.top = '50%';
        modelContainer.style.transform = 'translate(-50%, -50%)';
    }

    // Update the event listeners
    document.addEventListener('DOMContentLoaded', () => {
        // ...existing code...
        
        // Add event listeners for chat submission
        document.querySelector('.sendButton').addEventListener('click', handleChatSubmit);
        document.querySelector('.chat-input').addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                handleChatSubmit();
            }
        });
    });

    // Export animation functions
    window.modelAnimations = {
        startListening,
        stopListening,
        startSpeaking,
        stopSpeaking,
        showThinking,
        stopThinking,
        showGreeting,
        showError
    };

    function showErrorMessage(error) {
        const modelContainer = document.getElementById('model-container');
        const errorMessage = document.createElement('div');
        errorMessage.className = 'model-message thinking';
        errorMessage.style.color = '#ff4444'; // Red color for error
        errorMessage.innerHTML = `Error: ${error}`;
        
        // Remove any existing message
        const existingMessage = modelContainer.querySelector('.model-message');
        if (existingMessage) existingMessage.remove();
        
        modelContainer.appendChild(errorMessage);
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            if (errorMessage.parentNode === modelContainer) {
                gsap.to(errorMessage, {
                    opacity: 0,
                    y: -10,
                    duration: 0.3,
                    ease: "power2.in",
                    onComplete: () => errorMessage.remove()
                });
            }
        }, 5000);
    }

    // Update handleError function to use model message
    function handleError(error) {
        let errorMessage;
        if (!navigator.onLine) {
            errorMessage = "Please check your internet connection";
        } else if (error.message.includes('timeout')) {
            errorMessage = "Request timed out";
        } else if (error.message.includes('AI Error')) {
            errorMessage = error.message.replace('AI Error: ', '');
        } else {
            errorMessage = "Something went wrong. Please try again";
            console.error('Detailed error:', error);
        }
        
        showErrorMessage(errorMessage);
    }
};

function resetModelPosition() {
    const modelContainer = document.getElementById('model-container');
    if (!modelContainer) return;

    // Reset container position
    modelContainer.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
    modelContainer.style.right = '-3%';
    modelContainer.style.left = 'auto'; // Reset left position
    modelContainer.style.top = '50%';
    modelContainer.style.transform = 'translateY(-50%)';

    // Reset model rotation
    if (model) {
        gsap.to(model.rotation, {
            y: -Math.PI / 4,
            duration: 0.6,
            ease: "power2.inOut",
            onComplete: () => {
                // Add greeting message after model position reset
                createWelcomeMessage();
            }
        });
    } else {
        // If no model, still show greeting
        createWelcomeMessage();
    }
}

// Update window.startNewChat function
window.startNewChat = function() {
    if (isProcessingInput) {
        if (window.currentApiController) {
            window.currentApiController.abort();
        }
        isProcessingInput = false;
        enableInput();
        removeLoadingMessage('loading-' + Date.now());
    }

    // Remove existing greeting message if any
    const existingGreeting = document.querySelector('.model-message.greeting');
    if (existingGreeting) {
        gsap.to(existingGreeting, {
            opacity: 0,
            x: 20,
            duration: 0.3,
            ease: "power2.in",
            onComplete: () => existingGreeting.remove()
        });
    }

    // Reset model position (this will trigger new greeting message)
    resetModelPosition();
    
    // Reset chat container
    const chatBubbles = document.querySelector('.chat-bubbles-container');
    const chatInput = document.querySelector('.chat-input');
    const title = document.querySelector('.title');
    const bgOverlay = document.querySelector('.bg-overlay');
    
    chatBubbles.innerHTML = '';
    chatInput.value = '';
    title.classList.remove('title-animate');
    chatInput.classList.remove('chat-input-animate');
    bgOverlay.classList.remove('show');
    
    // Focus the input
    chatInput.focus();
};

// Add this new function
function createWelcomeMessage(container) {
    const userName = localStorage.getItem('userName') || 'User';
    const messages = [
        `Hi ${userName}! How can I assist you today?`,
        `Welcome back ${userName}! Ready to help!`,
        `Hello ${userName}! Let's work together!`,
        `Great to see you ${userName}! Ask me anything!`
    ];
    
    const welcomeMessage = document.createElement('div');
    welcomeMessage.className = 'model-message greeting';
    welcomeMessage.textContent = messages[Math.floor(Math.random() * messages.length)];
    container.appendChild(welcomeMessage);
    
    // Fade in the greeting message
    gsap.fromTo(welcomeMessage, 
        { opacity: 0, x: -20 },
        { opacity: 1, x: 0, duration: 0.4, delay: 0.3 }
    );
}
