let isProcessingInput = false;
let isGenerating = false;

function autoExpand(textarea) {
    const minHeight = 40;
    const maxHeight = 120;
    
    textarea.style.height = 'auto';
    const newHeight = Math.min(Math.max(textarea.scrollHeight, minHeight), maxHeight);
    textarea.style.height = `${newHeight}px`;
    
    // Show/hide scrollbar based on content
    if (textarea.scrollHeight > maxHeight) {
        textarea.style.overflowY = 'scroll';
    } else {
        textarea.style.overflowY = 'hidden';
    }
}

// Chatbot interaction logic
function animateTitleAndTextbox() {
    const title = document.querySelector('.title');
    const chatInput = document.querySelector('.chat-input');
    const chatContainer = document.querySelector('.chat-container');
    const buttonsContainer = document.querySelector('.buttons-container');
    
    chatContainer.style.height = '80vh';
    title.classList.add('title-animate');
    // Make title clickable when animated to corner
    title.style.pointerEvents = 'auto';
    title.style.cursor = 'pointer';
    chatInput.classList.add('chat-input-animate');
    
    // Ensure elements remain interactive after animation
    chatInput.style.pointerEvents = 'auto';
    buttonsContainer.style.pointerEvents = 'auto';
    
    // Show background
    const bgOverlay = document.querySelector('.bg-overlay');
    bgOverlay.classList.add('show');

    // Move model to left when chat container is active and has messages
    const modelContainer = document.getElementById('model-container');
    const chatBubbles = document.querySelector('.chat-bubbles-container');
    
    if (modelContainer && chatBubbles.children.length > 0) {
        gsap.to(modelContainer, {
            right: 'auto',
            left: '5%', // Changed from 15% to 5%
            top: '50%',
            duration: 0.6,
            ease: "power2.inOut",
            onStart: () => {
                modelContainer.style.transition = 'none';
                modelContainer.style.transform = 'translateY(-50%)';
                
                // Remove greeting message if exists
                const greetingMessage = modelContainer.querySelector('.model-message.greeting');
                if (greetingMessage) {
                    gsap.to(greetingMessage, {
                        opacity: 0,
                        duration: 0.3,
                        onComplete: () => greetingMessage.remove()
                    });
                }
            }
        });
    }
}

async function handleChatInput(event) {
    if (event.key === 'Enter') {
        if (!event.shiftKey) {
            // Enter without shift - send message
            event.preventDefault();
            const input = event.target.value.trim();
            if (input && !isProcessingInput) {
                try {
                    isProcessingInput = true;
                    disableInput();
                    
                    addChatBubble('user', input);
                    conversationContext.addMessage('user', input);
                    
                    event.target.value = '';
                    event.target.style.height = '40px';
                    animateTitleAndTextbox();
                    
                    const loadingId = showLoadingMessage();
                    const response = await fetchChatbotResponse(input);
                    removeLoadingMessage(loadingId);
                    
                    if (response) {
                        conversationContext.addMessage('assistant', response);
                        addChatBubble('ai', response);
                    } else {
                        throw new Error('No response from AI');
                    }
                } catch (error) {
                    handleError(error);
                } finally {
                    enableInput();
                    isProcessingInput = false;
                }
            }
        } else {
            // Shift+Enter - allow new line
            // Do nothing, let the default behavior add a new line
        }
    }
}

function showLoadingMessage() {
    const modelContainer = document.getElementById('model-container');
    const loadingMessage = document.createElement('div');
    loadingMessage.className = 'model-message thinking';
    loadingMessage.innerHTML = `Thinking<div class="loading-dots">
        <span></span><span></span><span></span>
    </div>`;
    
    // Remove any existing message
    const existingMessage = modelContainer.querySelector('.model-message');
    if (existingMessage) existingMessage.remove();
    
    modelContainer.appendChild(loadingMessage);
    return loadingMessage.id = 'loading-' + Date.now();
}

function removeLoadingMessage(id) {
    const loadingBubble = document.getElementById(id);
    if (loadingBubble) loadingBubble.remove();
}

function handleError(error) {
    const modelContainer = document.getElementById('model-container');
    const errorMessage = document.createElement('div');
    errorMessage.className = 'model-message thinking error';
    errorMessage.textContent = error.message || "Something went wrong. Please try again.";
    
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

// Fetch chatbot response from API
async function fetchChatbotResponse(input) {
    try {
        window.currentApiController = new AbortController();
        const timeoutId = setTimeout(() => window.currentApiController.abort(), 30000);
        
        const messages = [
            {
                role: 'system',
                content: 'You are Reality Merge AI, a helpful and knowledgeable assistant. Provide clear, accurate, and concise responses.'
            },
            ...conversationContext.messages,
            {
                role: 'user',
                content: input
            }
        ];

        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'HTTP-Referer': 'https://realitymerge.com',
                'X-Title': 'Reality Merge',
                'Authorization': 'Bearer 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'
            },
            body: JSON.stringify({
                model: 'nvidia/nemotron-3-nano-30b-a3b:free',
                messages: messages,
                temperature: 0.7,
                top_p: 0.95,
                stream: false
            }),
            signal: window.currentApiController.signal
        });
        
        clearTimeout(timeoutId);

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`API error: ${errorData.error?.message || 'Unknown error occurred'}`);
        }
        
        const data = await response.json();
        
        // Enhanced response parsing with detailed error handling
        if (!data || typeof data !== 'object') {
            throw new Error('Invalid response format: Response is not an object');
        }

        if (!data.choices || !Array.isArray(data.choices) || !data.choices.length) {
            throw new Error('Invalid response format: No choices array found');
        }

        const choice = data.choices[0];
        
        // Handle different response formats
        if (choice.message?.content) {
            return choice.message.content;
        }
        
        if (choice.text) {
            return choice.text;
        }
        
        if (choice.content) {
            return choice.content;
        }

        // If we get here, we couldn't find the response in any expected format
        console.error('Unexpected API response structure:', data);
        throw new Error('Could not parse AI response');
        
    } catch (error) {
        console.error('API Error:', error);
        
        // Show error in model message box
        window.modelAnimations.showError();
        
        if (!navigator.onLine) {
            throw new Error('Please check your internet connection');
        }
        
        if (error.name === 'AbortError') {
            throw new Error('Request timed out, please try again');
        }

        // Handle various error types
        const errorMessage = error.message.includes('API error:') ? 
            error.message : 
            'Unable to get response from AI. Please try again.';

        throw new Error(errorMessage);
    } finally {
        window.currentApiController = null;
        toggleStopButton(false);
    }
}

// Add conversation context management
const conversationContext = {
    messages: [],
    
    addMessage(role, content) {
        this.messages.push({ role, content });
        // Keep context window manageable
        if (this.messages.length > 10) {
            this.messages = this.messages.slice(-10);
        }
    },
    
    clear() {
        this.messages = [];
    }
};

// Add chat bubble
function addChatBubble(sender, message) {
    if (sender === 'error') return; // Skip error messages in chat
    const chatContainer = document.querySelector('.chat-bubbles-container');
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${sender}`;
    
    // Replace newlines with <br> tags for HTML rendering
    const formattedMessage = message.replace(/\n/g, '<br>');
    bubble.innerHTML = formattedMessage; // Use innerHTML instead of textContent
    
    // Add animation class
    bubble.style.opacity = '0';
    bubble.style.transform = 'translateY(20px)';
    
    chatContainer.appendChild(bubble);
    
    // Move model when first message is added
    if (chatContainer.children.length === 1) {
        const modelContainer = document.getElementById('model-container');
        if (modelContainer) {
            gsap.to(modelContainer, {
                right: 'auto',
                left: '5%', // Changed from 15% to 5%
                duration: 0.6,
                ease: "power2.inOut",
                onStart: () => {
                    modelContainer.style.transition = 'none';
                    // Remove greeting message
                    const greetingMessage = modelContainer.querySelector('.model-message.greeting');
                    if (greetingMessage) {
                        gsap.to(greetingMessage, {
                            opacity: 0,
                            duration: 0.3,
                            onComplete: () => greetingMessage.remove()
                        });
                    }
                }
            });
        }
    }
    
    // Trigger animation
    setTimeout(() => {
        bubble.style.transition = 'all 1s ease';
        bubble.style.opacity = '1';
        bubble.style.transform = 'translateY(0)';
    }, 100);
    
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

// New chat logic
function startNewChat() {
    if (!isProcessingInput) {
        if (!confirm('Are you sure you want to start a new chat? This will clear the current conversation.')) {
            return; // If user clicks Cancel, do nothing
        }
    } else {
        if (!confirm('AI is currently generating a response. Starting a new chat will cancel the response. Continue?')) {
            return; // If user clicks Cancel, do nothing
        }
    }
    
    // Stop any ongoing speech first
    if (speechManager && speechManager.isSpeaking) {
        speechManager.stop();
        
        // Reset speaker button state
        const speakerBtn = document.getElementById('speak-toggle');
        if (speakerBtn) {
            speakerBtn.classList.remove('active');
            const icon = speakerBtn.querySelector('i');
            icon.className = 'fas fa-volume-mute';
        }
    }
    
    // Handle ongoing processes
    if (isProcessingInput && window.currentApiController) {
        window.currentApiController.abort();
        isProcessingInput = false;
        enableInput();
        removeLoadingMessage('loading-' + Date.now());
    }
    
    // Reset chat immediately after confirmation
    resetChat();
}

// Remove any existing event listeners for modal clicks
document.removeEventListener('click', handleModalClick);

// Remove old modal code
function handleModalClick(e) {
    // Remove this function as it's no longer neededs
}

// Update resetChat function to handle everything in one place
function resetChat() {
    // Stop any ongoing speech
    speechManager.stop();
    
    // Close all panels
    const historyPanel = document.querySelector('.history-panel');
    const profilePanel = document.querySelector('.profile-panel');
    const backdrop = document.querySelector('.panel-backdrop');
    
    historyPanel.classList.remove('show');
    profilePanel.classList.remove('active');
    backdrop.classList.remove('show');
    
    // Reset conversation context
    conversationContext.clear();
    currentConversationId = null;
    
    // Reset UI elements
    const chatBubbles = document.querySelector('.chat-bubbles-container');
    const chatInput = document.querySelector('.chat-input');
    const title = document.querySelector('.title');
    const bgOverlay = document.querySelector('.bg-overlay');
    const modelContainer = document.getElementById('model-container');
    
    // Reset all elements with animations
    gsap.timeline()
        .to(chatBubbles, { opacity: 0, duration: 0.3, onComplete: () => chatBubbles.innerHTML = '' })
        .to(title, { className: '-=title-animate', duration: 0.3 })
        .to(chatInput, { className: '-=chat-input-animate', duration: 0.3 })
        .to(bgOverlay, { className: '-=show', duration: 0.3 })
        .to(modelContainer, {
            right: '-3%',
            left: 'auto',
            top: '50%',
            duration: 0.6,
            ease: "power2.inOut",
            onStart: () => {
                modelContainer.style.transition = 'none';
                modelContainer.style.transform = 'translateY(-50%)';
            },
            onComplete: () => {
                // Remove any existing messages first
                const existingMessages = modelContainer.querySelectorAll('.model-message');
                existingMessages.forEach(msg => {
                    gsap.to(msg, {
                        opacity: 0,
                        y: -10,
                        duration: 0.3,
                        onComplete: () => msg.remove()
                    });
                });
                
                // Only add new greeting after cleanup
                setTimeout(() => addGreetingMessage(modelContainer), 300);
            }
        });
    
    // Reset input and styles
    chatInput.value = '';
    chatInput.style.height = '40px';
    title.style.pointerEvents = 'none';
    title.style.cursor = 'default';
    
    chatInput.focus();
}

// Update the helper function to use dynamic welcome messages
function addGreetingMessage(modelContainer) {
    // Remove any existing greeting messages first
    const existingGreetings = modelContainer.querySelectorAll('.model-message.greeting');
    existingGreetings.forEach(greeting => {
        greeting.remove();
    });
    
    const userName = localStorage.getItem('userName') || 'User';
    const messages = [
        `Hi ${userName}! How can I assist you today?`,
        `Welcome back ${userName}! Ready to help!`,
        `Hello ${userName}! Let's work together!`,
        `Great to see you ${userName}! Ask me anything!`
    ];
    
    const greeting = document.createElement('div');
    greeting.className = 'model-message greeting';
    greeting.textContent = messages[Math.floor(Math.random() * messages.length)];
    modelContainer.appendChild(greeting);
    
    // Fade in the greeting message
    gsap.fromTo(greeting, 
        { opacity: 0, x: -20 },
        { opacity: 1, x: 0, duration: 0.4, delay: 0.3 }
    );
}

// Close modal when clicking outside
document.addEventListener('click', function(e) {
    const modal = document.getElementById('confirmModal');
    if (e.target === modal) {
        modal.classList.remove('show');
    }
});

// History logic
function showChatHistory() {
    const historyPanel = document.querySelector('.history-panel');
    const profilePanel = document.querySelector('.profile-panel');
    const backdrop = document.querySelector('.panel-backdrop');
    
    // Close profile panel if open
    profilePanel.classList.remove('active');
    
    // First handle the greeting message
    const modelContainer = document.getElementById('model-container');
    const greetingMessage = modelContainer.querySelector('.model-message.greeting');
    
    if (greetingMessage) {
        // Remove greeting message first
        gsap.to(greetingMessage, {
            opacity: 0,
            duration: 0.3,
            onComplete: () => {
                greetingMessage.remove();
                // Only move model after greeting is gone
                moveModelForHistory(modelContainer);
            }
        });
    } else {
        // If no greeting message, just move the model
        moveModelForHistory(modelContainer);
    }

    // Show history panel after model moves
    setTimeout(() => {
        historyPanel.classList.toggle('show');
        backdrop.classList.toggle('show');
        
        if (historyPanel.classList.contains('show')) {
            renderChatHistory();
        }
    }, 400); // Increased delay to ensure smooth transition
}

// Helper function to handle model movement
function moveModelForHistory(modelContainer) {
    if (modelContainer) {
        gsap.to(modelContainer, {
            right: 'auto',
            left: '5%',
            top: '50%',
            duration: 0.6,
            ease: "power2.inOut",
            onStart: () => {
                modelContainer.style.transition = 'none';
                modelContainer.style.transform = 'translateY(-50%)';
            }
        });
    }
}

function renderChatHistory() {
    const historyPanel = document.querySelector('.history-panel');
    historyPanel.innerHTML = '<h2>Chat History</h2>';
    
    // Group conversations by topic
    const groupedHistory = {};
    chatHistory.conversations.forEach(conv => {
        if (!groupedHistory[conv.topic]) {
            groupedHistory[conv.topic] = [];
        }
        groupedHistory[conv.topic].push(conv);
    });
    
    // Render each topic group
    Object.entries(groupedHistory).forEach(([topic, conversations]) => {
        const topicSection = document.createElement('div');
        topicSection.className = 'history-topic-section';
        topicSection.innerHTML = `
            <h3 class="history-topic-header">${topic.charAt(0).toUpperCase() + topic.slice(1)}</h3>
        `;
        
        conversations.forEach(conv => {
            const historyItem = document.createElement('div');
            historyItem.className = 'history-item';
            historyItem.dataset.id = conv.id; // Add data attribute for ID
            historyItem.innerHTML = `
                <div class="history-content">
                    <div class="timestamp">${conv.timestamp}</div>
                    <div class="preview">${conv.preview}</div>
                </div>
                <button class="delete-history">
                    <i class="fas fa-trash"></i>
                </button>
            `;
            
            // Add click handlers
            historyItem.querySelector('.history-content').onclick = () => loadConversation(conv);
            historyItem.querySelector('.delete-history').onclick = (e) => {
                e.stopPropagation();
                deleteHistoryItem(conv.id);
            };
            
            topicSection.appendChild(historyItem);
        });
        
        historyPanel.appendChild(topicSection);
    });
}

function deleteHistoryItem(id) {
    // Create modal dynamically each time
    const deleteModal = document.createElement('div');
    deleteModal.id = 'deleteModal';
    deleteModal.className = 'delete-modal';
    deleteModal.innerHTML = `
        <div class="delete-modal-content">
            <div class="delete-modal-icon">
                <i class="fas fa-trash-alt"></i>
            </div>
            <h3 class="delete-modal-title">Delete Conversation</h3>
            <p class="delete-modal-message">Are you sure you want to delete this conversation? This action cannot be undone.</p>
            <div class="delete-modal-buttons">
                <button class="delete-modal-button cancel">Cancel</button>
                <button class="delete-modal-button delete">Delete</button>
            </div>
        </div>
    `;
    
    // Remove any existing modal
    const existingModal = document.getElementById('deleteModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Add new modal to document
    document.body.appendChild(deleteModal);
    
    // Add event listeners
    const cancelBtn = deleteModal.querySelector('.delete-modal-button.cancel');
    const deleteBtn = deleteModal.querySelector('.delete-modal-button.delete');
    
    cancelBtn.onclick = closeDeleteModal;
    deleteBtn.onclick = () => {
        confirmDelete(id);
        closeDeleteModal();
    };
    
    // Show modal
    deleteModal.classList.add('show');
}

function closeDeleteModal() {
    const deleteModal = document.getElementById('deleteModal');
    if (deleteModal) {
        deleteModal.classList.remove('show');
        // Remove modal from DOM after animation
        setTimeout(() => deleteModal.remove(), 300);
    }
}

function confirmDelete(id) {
    // Convert id to number
    id = parseInt(id);
    
    // Check if this is the currently active conversation
    const isCurrentConversation = id === currentConversationId;
    
    // Delete from chat history
    chatHistory.deleteConversation(id);
    
    // Re-render the history panel
    renderChatHistory();
    
    // If this was the active conversation, reset the screen
    if (isCurrentConversation) {
        // Close the delete modal first
        const deleteModal = document.getElementById('deleteModal');
        if (deleteModal) {
            deleteModal.classList.remove('show');
            // Remove modal after animation
            setTimeout(() => deleteModal.remove(), 300);
        }
        
        // Close the history panel
        const historyPanel = document.querySelector('.history-panel');
        const backdrop = document.querySelector('.panel-backdrop');
        historyPanel.classList.remove('show');
        backdrop.classList.remove('show');
        
        // Reset the chat screen
        resetChat();
        return; // Skip the success notification since we're resetting
    }
    
    // Show success notification for non-active conversations
    const notification = document.createElement('div');
    notification.className = 'notification success';
    notification.textContent = 'Chat deleted successfully';
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, 3000);
}

function loadConversation(conversation) {
    if (isProcessingInput) {
        if (!confirm('A response is being generated. Do you want to stop and load this conversation?')) {
            return;
        }
        // Abort current API request if it exists
        if (window.currentApiController) {
            window.currentApiController.abort();
        }
        isProcessingInput = false;
        enableInput();
        removeLoadingMessage('loading-' + Date.now());
    }
    
    // Clear current chat
    document.querySelector('.chat-bubbles-container').innerHTML = '';
    
    // Set current conversation ID
    currentConversationId = conversation.id;
    
    // Move model to left and remove greeting message
    const modelContainer = document.getElementById('model-container');
    const greetingMessage = modelContainer.querySelector('.model-message.greeting');
    
    if (modelContainer) {
        modelContainer.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
        modelContainer.style.right = '-10';
        modelContainer.style.left = '5%'; // Changed from -10% to 5%
        modelContainer.style.transform = 'translateY(-50%)';
        
        // Remove greeting message with fade out animation
        if (greetingMessage) {
            gsap.to(greetingMessage, {
                opacity: 0,
                duration: 0.3,
                onComplete: () => greetingMessage.remove()
            });
        }
    }
    
    // Load messages and animate UI
    conversation.messages.forEach(msg => {
        addChatBubble(msg.sender, msg.message);
    });
    
    animateTitleAndTextbox();
}

// Profile logic

// Update chat history management
const chatHistory = {
    conversations: [],
    currentUser: null,
    
    addConversation(message) {
        const userEmail = this.currentUser;
        const topic = this.detectTopic(message); // New function to detect topic
        
        const conversation = {
            id: Date.now(),
            userEmail: userEmail,
            topic: topic,
            timestamp: new Date().toLocaleString(),
            preview: message.substring(0, 50) + (message.length > 50 ? '...' : ''),
            messages: []
        };
        this.conversations.unshift(conversation);
        this.saveToLocalStorage();
        return conversation;
    },

    addMessage(conversationId, message, sender) {
        const conversation = this.conversations.find(c => c.id === conversationId);
        if (conversation) {
            conversation.messages.push({
                sender,
                message,
                timestamp: new Date().toLocaleString()
            });
            // Update preview if it's the first message
            if (conversation.messages.length === 1) {
                conversation.preview = message.substring(0, 50) + (message.length > 50 ? '...' : '');
            }
            this.saveToLocalStorage();
        }
    },

    detectTopic(message) {
        // Define topic keywords
        const topics = {
            'technical': ['code', 'programming', 'software', 'development', 'bug', 'error'],
            'academic': ['study', 'research', 'education', 'school', 'college', 'university'],
            'business': ['market', 'sales', 'finance', 'business', 'strategy', 'investment'],
            'general': ['help', 'advice', 'question', 'opinion', 'suggestion'],
        };

        // Convert message to lowercase for case-insensitive matching
        const lowerMessage = message.toLowerCase();
        
        // Check message against topic keywords
        for (const [topic, keywords] of Object.entries(topics)) {
            if (keywords.some(keyword => lowerMessage.includes(keyword))) {
                return topic;
            }
        }
        
        return 'general'; // Default topic
    },

    saveToLocalStorage() {
        // Get existing history
        const saved = localStorage.getItem('chatHistory');
        let allHistory = saved ? JSON.parse(saved) : [];
        
        // Remove current user's old conversations
        const userEmail = this.currentUser;
        allHistory = allHistory.filter(conv => conv.userEmail !== userEmail);
        
        // Add current user's updated conversations
        allHistory = [...this.conversations, ...allHistory];
        
        // Save back to localStorage
        localStorage.setItem('chatHistory', JSON.stringify(allHistory));
    },
    
    loadFromLocalStorage(userEmail) {
        try {
            const saved = localStorage.getItem('chatHistory');
            if (saved) {
                const allHistory = JSON.parse(saved);
                this.conversations = allHistory.filter(conv => conv.userEmail === userEmail) || [];
                this.currentUser = userEmail;
                
                // Sort conversations
                this.conversations.sort((a, b) => {
                    if (a.topic === b.topic) {
                        return new Date(b.timestamp) - new Date(a.timestamp);
                    }
                    return a.topic.localeCompare(b.topic);
                });
            } else {
                this.conversations = [];
            }
        } catch (error) {
            console.error('Error loading chat history:', error);
            this.conversations = [];
        }
    },
    
    deleteConversation(id) {
        this.conversations = this.conversations.filter(c => c.id !== id);
        this.saveToLocalStorage();
    },
    
    saveCurrentChat() {
        const messages = document.querySelectorAll('.chat-bubble');
        if (messages.length > 0) {
            const firstMessage = messages[0].textContent;
            const conv = this.addConversation(firstMessage);
            
            messages.forEach(msg => {
                const sender = msg.classList.contains('user') ? 'user' : 'ai';
                this.addMessage(conv.id, msg.textContent, sender);
            });
        }
    }
};

// Add current conversation ID tracking
let currentConversationId = null;

// Update addChatBubble to save to history
const originalAddChatBubble = addChatBubble;
addChatBubble = function(sender, message) {
    originalAddChatBubble(sender, message);
    
    try {
        if (currentConversationId) {
            // Add to existing conversation
            chatHistory.addMessage(currentConversationId, message, sender);
        } else {
            // Create new conversation
            const conv = chatHistory.addConversation(message);
            currentConversationId = conv.id;
            chatHistory.addMessage(conv.id, message, sender);
        }
    } catch (error) {
        console.error('Failed to save chat:', error);
    }
};

// Load history on startup

// Event listeners
document.querySelector('.chat-input').addEventListener('keydown', handleChatInput);
document.querySelector('.sidebarButton:nth-child(1)').addEventListener('click', startNewChat);
document.querySelector('.sidebarButton:nth-child(2)').addEventListener('click', showChatHistory);
document.querySelector('.sidebarButton:nth-child(3)').addEventListener('click', function() {
    const profilePanel = document.querySelector('.profile-panel');
    
    // Close any other open panels
    document.querySelectorAll('.floating-panel').forEach(panel => {
        if (panel !== profilePanel) {
            panel.classList.remove('active');
        }
    });
    
    // Toggle profile panel
    profilePanel.classList.toggle('active');
    if (profilePanel.classList.contains('active')) {
        updateProfileStats();
    }
});

// Add event listener for input
document.querySelector('.chat-input').addEventListener('input', function() {
    autoExpand(this);
});

// Update send button functionality to prevent model movement with empty input
document.querySelector('.sendButton').addEventListener('click', async function() {
    const chatInput = document.querySelector('.chat-input');
    const sendButton = document.querySelector('.sendButton img');
    const input = chatInput.value.trim();
    
    if (isGenerating) {
        // If currently generating, treat as stop button
        if (window.currentApiController) {
            window.currentApiController.abort();
        }
        isProcessingInput = false;
        isGenerating = false;
        enableInput();
        toggleSendStopButton(false);
        return;
    }
    
    if (!input) return;
    
    try {
        isProcessingInput = true;
        isGenerating = true;
        disableInput();
        toggleSendStopButton(true);
        
        addChatBubble('user', input);
        chatInput.value = '';
        chatInput.style.height = '40px';
        animateTitleAndTextbox();
        
        const loadingId = showLoadingMessage();
        const response = await fetchChatbotResponse(input);
        removeLoadingMessage(loadingId);
        
        addChatBubble('ai', response);
    } catch (error) {
        handleError(error);
    } finally {
        enableInput();
        isProcessingInput = false;
        isGenerating = false;
        toggleSendStopButton(false);
    }
});

document.querySelector('.attachmentButton').addEventListener('click', function() {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';  // Only accept images
    fileInput.style.display = 'none';
    
    fileInput.onchange = async function(e) {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                addChatBubble('error', 'File size must be less than 5MB');
                return;
            }

            try {
                // Create image preview in chat
                const reader = new FileReader();
                reader.onload = async function(event) {
                    // Add image bubble to chat
                    addImageBubble('user', event.target.result);
                    
                    // Process image with AI
                    const loadingId = showLoadingMessage();
                    try {
                        const response = await processImageWithAI(file);
                        removeLoadingMessage(loadingId);
                        addChatBubble('ai', response);
                    } catch (error) {
                        removeLoadingMessage(loadingId);
                        handleError(error);
                    }
                };
                reader.readAsDataURL(file);
            } catch (error) {
                handleError(error);
            }
        }
    };
    
    document.body.appendChild(fileInput);
    fileInput.click();
    document.body.removeChild(fileInput);
});

// Add new function to create image bubbles
function addImageBubble(sender, imageUrl) {
    const chatContainer = document.querySelector('.chat-bubbles-container');
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${sender}`;
    
    // Create image element
    const img = document.createElement('img');
    img.src = imageUrl;
    img.style.maxWidth = '100%';
    img.style.borderRadius = '8px';
    img.style.cursor = 'pointer';
    
    // Add click handler to show full size image
    img.onclick = () => {
        showFullSizeImage(imageUrl);
    };
    
    bubble.appendChild(img);
    chatContainer.appendChild(bubble);
    
    // Animate bubble
    bubble.style.opacity = '0';
    bubble.style.transform = 'translateY(20px)';
    
    setTimeout(() => {
        bubble.style.transition = 'all 1s ease';
        bubble.style.opacity = '1';
        bubble.style.transform = 'translateY(0)';
    }, 100);
    
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

// Add function to show full size image
function showFullSizeImage(imageUrl) {
    const overlay = document.createElement('div');
    overlay.className = 'image-overlay';
    
    const img = document.createElement('img');
    img.src = imageUrl;
    
    overlay.appendChild(img);
    document.body.appendChild(overlay);
    
    // Add click handler to close
    overlay.onclick = () => {
        overlay.remove();
    };
    
    // Animate overlay
    requestAnimationFrame(() => overlay.classList.add('show'));
}

// Add function to process image with AI
async function processImageWithAI(imageFile) {
    try {
        const formData = new FormData();
        formData.append('image', imageFile);
        
        const response = await fetch('https://openrouter.ai/api/v1/chat/vision', {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer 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'
            },
            body: formData
        });
        
        if (!response.ok) {
            throw new Error('Failed to process image');
        }
        
        const data = await response.json();
        return data.choices[0].message.content;
    } catch (error) {
        throw new Error('Failed to analyze image: ' + error.message);
    }
}

// Keyboard shortcut for send (Ctrl/Cmd + Enter)
document.querySelector('.chat-input').addEventListener('keydown', function(event) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        document.querySelector('.sendButton').click();
    }
});

// Update scrollToBottom function to be smoother
function scrollToBottom() {
    const chatContainer = document.querySelector('.chat-bubbles-container');
    const lastMessage = chatContainer.lastElementChild;
    
    if (lastMessage) {
        requestAnimationFrame(() => {
            lastMessage.scrollIntoView({ behavior: 'smooth', block: 'end' });
        });
    }
}

function disableInput() {
    const chatInput = document.querySelector('.chat-input');
    const sendButton = document.querySelector('.sendButton');
    const attachmentButton = document.querySelector('.attachmentButton');
    
    chatInput.disabled = true;
    sendButton.disabled = true;
    attachmentButton.disabled = true;
    
    chatInput.style.opacity = '0.7';
    sendButton.style.opacity = '0.5';
    attachmentButton.style.opacity = '0.5';
}

function enableInput() {
    const chatInput = document.querySelector('.chat-input');
    const sendButton = document.querySelector('.sendButton');
    const attachmentButton = document.querySelector('.attachmentButton');
    
    // Enable all interactive elements
    chatInput.disabled = false;
    sendButton.disabled = false;
    attachmentButton.disabled = false;
    
    // Reset styles and ensure pointer events work
    chatInput.style.opacity = '1';
    chatInput.style.pointerEvents = 'auto';
    sendButton.style.opacity = '1';
    sendButton.style.pointerEvents = 'auto';
    attachmentButton.style.opacity = '1';
    attachmentButton.style.pointerEvents = 'auto';
    
    // Re-attach event listeners
    chatInput.addEventListener('keydown', handleChatInput);
    sendButton.addEventListener('click', handleSendButton);
    
    chatInput.focus();
}

// Add this new function to handle send button clicks
function handleSendButton() {
    const chatInput = document.querySelector('.chat-input');
    const input = chatInput.value.trim();
    
    if (input && !isProcessingInput) {
        // Simulate Enter key press
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            code: 'Enter',
            keyCode: 13,
            which: 13
        });
        chatInput.dispatchEvent(event);
    }
}

// Add this new function to update send button appearance
function toggleSendStopButton(isGenerating) {
    const sendButton = document.querySelector('.sendButton');
    const buttonIcon = sendButton.querySelector('img');
    
    if (isGenerating) {
        buttonIcon.src = 'Icons/StopIcon.png';
        buttonIcon.alt = 'Stop';
        sendButton.classList.add('stop');
        disableInput();
    } else {
        buttonIcon.src = 'Icons/SendIcon.png';
        buttonIcon.alt = 'Send';
        sendButton.classList.remove('stop');
        enableInput();
    }
}

// Update session management
async function checkSession() {
    try {
        const userEmail = localStorage.getItem('userEmail');
        const isLoggedIn = localStorage.getItem('isLoggedIn');
        
        if (!userEmail || !isLoggedIn) {
            window.location.href = 'login.html';
            return;
        }

        // Add offline mode check
        if (!navigator.onLine) {
            console.warn('Running in offline mode');
            return;
        }

        try {
            const response = await fetch('http://localhost:3000/api/check-session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: userEmail })
            });

            if (!response.ok) {
                throw new Error('Session check failed');
            }

            const data = await response.json();
            if (!data.valid) {
                localStorage.clear();
                window.location.href = 'login.html';
            }
        } catch (error) {
            // Handle connection errors gracefully
            console.warn('Server connection failed, continuing in offline mode');
            // Don't redirect, allow local functionality
        }
    } catch (error) {
        console.error('Session check failed:', error);
        // Only redirect on critical errors
        if (error.message === 'Session check failed') {
            window.location.href = 'login.html';
        }
    }
}

// Add offline mode detection
window.addEventListener('online', function() {
    console.log('Back online, resuming normal operation');
});

window.addEventListener('offline', function() {
    console.warn('Connection lost, switching to offline mode');
});

// Add new function to initialize UI elements
function initializeUI() {
    // Reset chat container
    const chatContainer = document.querySelector('.chat-container');
    const chatBubbles = document.querySelector('.chat-bubbles-container');
    const title = document.querySelector('.title');
    const chatInput = document.querySelector('.chat-input');
    const buttonsContainer = document.querySelector('.buttons-container');
    
    // Clear any existing chat bubbles
    chatBubbles.innerHTML = '';
    
    // Reset container styles
    chatContainer.style.background = 'transparent';
    chatContainer.style.height = 'auto';
    
    // Reset title and input classes
    title.classList.remove('title-animate', 'title-animate-reverse');
    chatInput.classList.remove('chat-input-animate', 'chat-input-animate-reverse');
    
    // Enable input and buttons
    chatInput.disabled = false;
    chatInput.value = '';
    chatInput.style = '';
    
    // Reset buttons container
    buttonsContainer.style = '';
    buttonsContainer.classList.remove('animate');
    
    // Hide background overlay
    const bgOverlay = document.querySelector('.bg-overlay');
    bgOverlay.classList.remove('show');
    
    // Reset conversation context
    conversationContext.clear();
    currentConversationId = null;
    
    // Load chat history
    chatHistory.loadFromLocalStorage();
}

// Add the initializeUI call to DOMContentLoaded
document.addEventListener('DOMContentLoaded', function() {
    checkSession();
    initializeChatbotProfile();
    initializeProfile();
    setupProfileListeners();
    
    // Initialize UI elements
    initializeUI();
    
    // ...rest of the existing DOMContentLoaded code...
});

// Add session management
async function checkSession() {
    try {
        const userEmail = localStorage.getItem('userEmail');
        const isLoggedIn = localStorage.getItem('isLoggedIn');
        
        if (!userEmail || !isLoggedIn) {
            window.location.href = 'login.html';
            return;
        }

        // Only make the API call if we have the required data
        const response = await fetch('http://localhost:3000/api/check-session', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email: userEmail })
        });

        if (!response.ok) {
            throw new Error('Session check failed');
        }

        const data = await response.json();
        
        if (!data.valid) {
            localStorage.clear();
            window.location.href = 'login.html';
        }
    } catch (error) {
        console.error('Session check failed:', error);
        // Don't redirect on error, just log it
        // This prevents infinite redirects if server is down
    }
}

// Initialize profile in chatbot
function initializeChatbotProfile() {
    const userName = localStorage.getItem('userName');
    if (userName) {
        document.querySelector('.profile-name').textContent = userName;
        document.querySelector('.profile-avatar').textContent = userName[0].toUpperCase();
    }
}

document.addEventListener('DOMContentLoaded', function() {
    checkSession();
    initializeChatbotProfile();
    // Initialize profile
    initializeProfile();
    setupProfileListeners();
    
    // Profile panel toggle
    const profileBtn = document.querySelector('.sidebarButton:nth-child(3)');
    const profilePanel = document.querySelector('.profile-panel');
    
    if (profileBtn) {
        profileBtn.addEventListener('click', function() {
            // Close any other open panels
            document.querySelectorAll('.floating-panel').forEach(panel => {
                if (panel !== profilePanel) {
                    panel.classList.remove('active');
                }
            });
            
            // Toggle profile panel
            profilePanel.classList.toggle('active');
            if (profilePanel.classList.contains('active')) {
                updateProfileStats();
            }
        });
    }

    // Close panels when clicking outside
    document.addEventListener('click', function(event) {
        if (!event.target.closest('.sidebar') && !event.target.closest('.profile-panel')) {
            profilePanel.classList.remove('active');
        }
    });
});

// Update the profile button click handler
document.querySelector('.sidebarButton:nth-child(3)').addEventListener('click', function() {
    const profilePanel = document.querySelector('.profile-panel');
    const historyPanel = document.querySelector('.history-panel');
    
    // Close history panel if open
    historyPanel.classList.remove('show');
    
    // Toggle profile panel with active class
    profilePanel.classList.toggle('active');
    
    // Update stats if panel is being shown
    if (profilePanel.classList.contains('active')) {
        updateProfileStats();
    }
});

function initializeProfile() {
    const userName = localStorage.getItem('userName');
    const userEmail = localStorage.getItem('userEmail');
    
    if (!userName || !userEmail) {
        window.location.href = 'login.html';
        return;
    }
    
    document.querySelector('.profile-name').textContent = userName;
    document.querySelector('.profile-avatar').textContent = userName[0].toUpperCase();
    document.querySelector('.profile-email').textContent = userEmail;
    
    updateProfileStats();
}

function setupProfileListeners() {
    const editProfileBtn = document.getElementById('editProfileBtn');
    const signOutBtn = document.getElementById('signOutBtn');

    editProfileBtn.addEventListener('click', handleEditProfile);
    signOutBtn.addEventListener('click', handleSignOut);
}

function handleEditProfile() {
    const userName = prompt('Enter new name:', document.querySelector('.profile-name').textContent);
    if (userName && userName.trim()) {
        localStorage.setItem('userName', userName.trim());
        document.querySelector('.profile-name').textContent = userName.trim();
        document.querySelector('.profile-avatar').textContent = userName.trim()[0].toUpperCase();
        
        // Update server
        updateProfileOnServer({
            email: localStorage.getItem('userEmail'),
            name: userName.trim()
        });
    }
}

function handleSignOut() {
    if (confirm('Are you sure you want to sign out?')) {
        // Save current chat history before signing out
        chatHistory.saveToLocalStorage();
        
        // Clear everything except chat history
        const savedHistory = localStorage.getItem('chatHistory');
        localStorage.clear();
        localStorage.setItem('chatHistory', savedHistory);
        
        // Prevent back navigation after logout
        window.location.replace('login.html');
    }
}

async function updateProfileOnServer(data) {
    try {
        const response = await fetch('http://localhost:3000/api/profile/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        if (!response.ok) {
            throw new Error('Failed to update profile');
        }
    } catch (error) {
        console.error('Profile update failed:', error);
        addChatBubble('error', 'Failed to update profile. Changes are only saved locally.');
    }
}

function updateProfileStats() {
    const totalChats = chatHistory.conversations.length;
    let totalMessages = 0;
    
    chatHistory.conversations.forEach(conv => {
        totalMessages += conv.messages.length;
    });
    
    document.querySelector('.stat-item:first-child .stat-value').textContent = totalChats;
    document.querySelector('.stat-item:last-child .stat-value').textContent = totalMessages;
}

// Update event listeners to handle one-panel-at-a-time logic
document.addEventListener('DOMContentLoaded', function() {
    const historyBtn = document.querySelector('.sidebarButton:nth-child(2)');
    const profileBtn = document.querySelector('.sidebarButton:nth-child(3)');
    const historyPanel = document.querySelector('.history-panel');
    const profilePanel = document.querySelector('.profile-panel');

    // History button click handler
    historyBtn.addEventListener('click', function() {
        profilePanel.classList.remove('active'); // Close profile panel
        historyPanel.classList.toggle('show'); // Toggle history panel
        
        if (historyPanel.classList.contains('show')) {
            renderChatHistory();
        }
    });

    // Profile button click handler
    profileBtn.addEventListener('click', function() {
        historyPanel.classList.remove('show'); // Close history panel
        profilePanel.classList.toggle('active'); // Toggle profile panel
        
        if (profilePanel.classList.contains('active')) {
            updateProfileStats();
        }
    });

    // Close panels when clicking outside
    document.addEventListener('click', function(event) {
        if (!event.target.closest('.sidebar') && 
            !event.target.closest('.history-panel') && 
            !event.target.closest('.profile-panel')) {
            historyPanel.classList.remove('show');
            profilePanel.classList.remove('active');
        }
    });

    // Initialize other features
    checkSession();
    initializeChatbotProfile();
    initializeProfile();
    setupProfileListeners();
});

// Remove old event listeners

document.addEventListener('DOMContentLoaded', function() {
    // Initialize all panels
    const historyBtn = document.querySelector('.sidebarButton:nth-child(2)');
    const profileBtn = document.querySelector('.sidebarButton:nth-child(3)');
    const historyPanel = document.querySelector('.history-panel');
    const profilePanel = document.querySelector('.profile-panel');
    
    // Close all panels initially
    function closeAllPanels() {
        historyPanel.classList.remove('show');
        profilePanel.classList.remove('active');
    }

    // History button click handler
    historyBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        profilePanel.classList.remove('active');
        historyPanel.classList.toggle('show');
        
        if (historyPanel.classList.contains('show')) {
            renderChatHistory();
        }
    });

    // Profile button click handler
    profileBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        historyPanel.classList.remove('show');
        profilePanel.classList.toggle('active');
        
        if (profilePanel.classList.contains('active')) {
            updateProfileStats();
        }
    });

    // Close panels when clicking outside
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.sidebar') && 
            !e.target.closest('.history-panel') && 
            !e.target.closest('.profile-panel')) {
            closeAllPanels();
        }
    });

    // Initialize other features
    checkSession();
    initializeChatbotProfile();
    initializeProfile();
    setupProfileListeners();
});

// Remove any duplicate event listeners from other parts of the code

// Update initialization sequence
document.addEventListener('DOMContentLoaded', async function() {
    // Prevent back navigation
    window.history.pushState(null, '', window.location.href);
    window.addEventListener('popstate', function() {
        window.history.pushState(null, '', window.location.href);
    });

    try {
        // Check if user is logged in and get current user data
        const userEmail = localStorage.getItem('userEmail');
        const userName = localStorage.getItem('userName');
        const isLoggedIn = localStorage.getItem('isLoggedIn');
        
        if (!userEmail || !userName || !isLoggedIn) {
            console.error('No user data found');
            window.location.replace('login.html');
            return;
        }

        // Initialize core components with user data
        await initializeComponents({
            email: userEmail,
            name: userName
        });
        
    } catch (error) {
        console.error('Initialization error:', error);
        // Don't show error message on initial load
    }
});

async function initializeComponents(userData) {
    try {
        // Initialize chat history for specific user
        chatHistory.loadFromLocalStorage(userData.email);
        
        // Initialize conversation context
        conversationContext.clear();
        
        // Initialize UI elements
        initializeUI();
        
        // Initialize profile with user data
        initializeProfile(userData);
        
        // Update profile display
        document.querySelector('.profile-name').textContent = userData.name;
        document.querySelector('.profile-email').textContent = userData.email;
        document.querySelector('.profile-avatar').textContent = userData.name[0].toUpperCase();
        
        // Update stats
        updateProfileStats();

        // Don't make any API calls until user interacts
        isProcessingInput = false;
    } catch (error) {
        console.error('Component initialization error:', error);
        // Don't show error message on initial load
    }
}

// Add proper event listener for new chat button
document.addEventListener('DOMContentLoaded', function() {
    // Add event listener specifically for the first sidebar button (New Chat)
    document.querySelector('.sidebarButton:first-child').addEventListener('click', function() {
        window.startNewChat(); // Call the startNewChat function from 3dModel.js
    });
    
    // ...rest of your existing DOMContentLoaded code...
});

function toggleProfilePanel() {
    const profilePanel = document.querySelector('.profile-panel');
    const historyPanel = document.querySelector('.history-panel');
    const backdrop = document.querySelector('.panel-backdrop');
    
    // Close history panel if open
    historyPanel.classList.remove('show');
    
    // Toggle profile panel and backdrop with a slight delay
    setTimeout(() => {
        profilePanel.classList.toggle('active');
        backdrop.classList.toggle('show');
        
        if (profilePanel.classList.contains('active')) {
            updateProfileStats();
        }
    }, 50);
}

// Update event listeners
document.addEventListener('DOMContentLoaded', function() {
    // Add backdrop element
    const backdrop = document.createElement('div');
    backdrop.className = 'panel-backdrop';
    document.body.appendChild(backdrop);
    
    const historyBtn = document.querySelector('.sidebarButton:nth-child(2)');
    const profileBtn = document.querySelector('.sidebarButton:nth-child(3)');
    
    historyBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        showChatHistory();
    });
    
    profileBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        toggleProfilePanel();
    });
    
    // Close panels when clicking backdrop
    backdrop.addEventListener('click', function() {
        const historyPanel = document.querySelector('.history-panel');
        const profilePanel = document.querySelector('.profile-panel');
        
        historyPanel.classList.remove('show');
        profilePanel.classList.remove('active');
        backdrop.classList.remove('show');
    });
    
    // ...rest of your existing DOMContentLoaded code...
});

function showChatHistory() {
    const historyPanel = document.querySelector('.history-panel');
    const profilePanel = document.querySelector('.profile-panel');
    const backdrop = document.querySelector('.panel-backdrop');
    
    // Close profile panel if open
    profilePanel.classList.remove('active');
    
    // First handle the greeting message
    const modelContainer = document.getElementById('model-container');
    const greetingMessage = modelContainer.querySelector('.model-message.greeting');
    
    if (greetingMessage) {
        // Remove greeting message first
        gsap.to(greetingMessage, {
            opacity: 0,
            duration: 0.3,
            onComplete: () => {
                greetingMessage.remove();
                // Only move model after greeting is gone
                moveModelForHistory(modelContainer);
            }
        });
    } else {
        // If no greeting message, just move the model
        moveModelForHistory(modelContainer);
    }

    // Show history panel after model moves
    setTimeout(() => {
        historyPanel.classList.toggle('show');
        backdrop.classList.toggle('show');
        
        if (historyPanel.classList.contains('show')) {
            renderChatHistory();
        }
    }, 400); // Increased delay to ensure smooth transition
}

// Helper function to handle model movement
function moveModelForHistory(modelContainer) {
    if (modelContainer) {
        gsap.to(modelContainer, {
            right: 'auto',
            left: '5%',
            top: '50%',
            duration: 0.6,
            ease: "power2.inOut",
            onStart: () => {
                modelContainer.style.transition = 'none';
                modelContainer.style.transform = 'translateY(-50%)';
            }
        });
    }
}

// Clean up and consolidate panel management
function setupPanelListeners() {
    const historyBtn = document.querySelector('.sidebarButton:nth-child(2)');
    const profileBtn = document.querySelector('.sidebarButton:nth-child(3)');
    const historyPanel = document.querySelector('.history-panel');
    const profilePanel = document.querySelector('.profile-panel');
    const backdrop = document.querySelector('.panel-backdrop');

    // Create new buttons to remove old listeners
    const newHistoryBtn = historyBtn.cloneNode(true);
    const newProfileBtn = profileBtn.cloneNode(true);
    historyBtn.parentNode.replaceChild(newHistoryBtn, historyBtn);
    profileBtn.parentNode.replaceChild(newProfileBtn, profileBtn);

    // Add new history button listener
    newHistoryBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        profilePanel.classList.remove('active');
        backdrop.classList.toggle('show');
        historyPanel.classList.toggle('show');
        
        if (historyPanel.classList.contains('show')) {
            renderChatHistory();
        }
    });

    // Add new profile button listener
    newProfileBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        historyPanel.classList.remove('show');
        backdrop.classList.toggle('show');
        profilePanel.classList.toggle('active');
        
        if (profilePanel.classList.contains('active')) {
            updateProfileStats();
        }
    });

    // Handle clicks outside panels
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.sidebar') && 
            !e.target.closest('.history-panel') && 
            !e.target.closest('.profile-panel')) {
            historyPanel.classList.remove('show');
            profilePanel.classList.remove('active');
            backdrop.classList.remove('show');
        }
    });
}

// Update DOMContentLoaded
document.addEventListener('DOMContentLoaded', function() {
    // Ensure backdrop exists
    if (!document.querySelector('.panel-backdrop')) {
        const backdrop = document.createElement('div');
        backdrop.className = 'panel-backdrop';
        document.body.appendChild(backdrop);
    }
    
    setupPanelListeners();
    // ...rest of your existing initialization code...
});

// Remove duplicate event listeners and functions
// Delete or comment out any other event listeners for sidebar buttons
// and any duplicate showChatHistory or toggleProfilePanel functions

// Update title click handler
document.addEventListener('DOMContentLoaded', function() {
    // Add title click handler
    const title = document.querySelector('.title');
    title.addEventListener('click', confirmNavigation);
    
    // Update navigation functions
    window.confirmNavigation = function() {
        const modal = document.getElementById('navigationModal');
        modal.classList.add('show');
    }
    
    window.closeNavigationModal = function() {
        const modal = document.getElementById('navigationModal');
        modal.classList.remove('show');
    }
    
    window.navigateToLanding = function() {
        window.location.href = './RealityMerge.html';
    }
});

// Update the send button click handler
document.querySelector('.sendButton').addEventListener('click', async function() {
    const chatInput = document.querySelector('.chat-input');
    const input = chatInput.value.trim();
    
    if (isGenerating) {
        // If currently generating, treat as stop button
        if (window.currentApiController) {
            window.currentApiController.abort();
        }
        isProcessingInput = false;
        isGenerating = false;
        enableInput();
        toggleSendStopButton(false);
        return;
    }
    
    if (!input) return;
    
    try {
        isProcessingInput = true;
        isGenerating = true;
        toggleSendStopButton(true);
        
        // ... rest of the send button code ...
        
    } catch (error) {
        handleError(error);
    } finally {
        enableInput();
        isProcessingInput = false;
        isGenerating = false;
        toggleSendStopButton(false);
    }
});

// Add new function to toggle stop button
function toggleStopButton(showStop) {
    const sendButton = document.querySelector('.sendButton');
    if (showStop) {
        sendButton.classList.add('stop');
    } else {
        sendButton.classList.remove('stop');
    }
}

// Speech synthesis setup and management
const speechManager = {
    isSpeaking: false,
    synth: window.speechSynthesis,
    voices: {},
    
    init() {
        const loadVoices = () => {
            const availableVoices = this.synth.getVoices();
            console.log('Available voices:', availableVoices);
            
            // Group voices by language
            availableVoices.forEach(voice => {
                const langCode = voice.lang.split('-')[0];
                if (!this.voices[langCode]) {
                    this.voices[langCode] = [];
                }
                this.voices[langCode].push(voice);
            });
            
            // Sort voices by quality (prefer native speakers)
            Object.keys(this.voices).forEach(lang => {
                this.voices[lang].sort((a, b) => {
                    if (a.localService && !b.localService) return -1;
                    if (!a.localService && b.localService) return 1;
                    return 0;
                });
            });
            
            console.log('Organized voices:', this.voices);
        };

        loadVoices();
        this.synth.onvoiceschanged = loadVoices;

        const speakerBtn = document.getElementById('speak-toggle');
        if (speakerBtn) {
            speakerBtn.addEventListener('click', () => this.toggleSpeech());
        }
    },

    detectLanguage(text) {
        // Language detection patterns
        const patterns = {
            hi: /[\u0900-\u097F]/,    // Hindi
            gu: /[\u0A80-\u0AFF]/,    // Gujarati
            bn: /[\u0980-\u09FF]/,    // Bengali
            ta: /[\u0B80-\u0BFF]/,    // Tamil
            te: /[\u0C00-\u0C7F]/,    // Telugu
            kn: /[\u0C80-\u0CFF]/,    // Kannada
            ml: /[\u0D00-\u0D7F]/,    // Malayalam
            pa: /[\u0A00-\u0A7F]/,    // Punjabi
            ar: /[\u0600-\u06FF]/,    // Arabic
            zh: /[\u4E00-\u9FFF]/,    // Chinese
            ja: /[\u3040-\u30FF]/,    // Japanese
            ko: /[\uAC00-\uD7AF]/,    // Korean
            th: /[\u0E00-\u0E7F]/,    // Thai
            ru: /[\u0400-\u04FF]/,    // Russian
            el: /[\u0370-\u03FF]/,    // Greek
            he: /[\u0590-\u05FF]/,    // Hebrew
            en: /^[a-zA-Z\s.,!?]+$/   // English
        };

        // Test text against each pattern
        for (const [lang, pattern] of Object.entries(patterns)) {
            if (pattern.test(text)) return lang;
        }
        
        return 'en'; // Default to English
    },

    getBestVoice(langCode) {
        // Try exact language match
        if (this.voices[langCode]?.length > 0) {
            return this.voices[langCode][0];
        }
        
        // Fallback chain for Indian languages
        const indianLangFallbacks = {
            gu: ['hi', 'en-IN', 'en'],
            hi: ['en-IN', 'en'],
            bn: ['hi', 'en-IN', 'en'],
            ta: ['hi', 'en-IN', 'en'],
            te: ['hi', 'en-IN', 'en'],
            kn: ['hi', 'en-IN', 'en'],
            ml: ['hi', 'en-IN', 'en'],
            pa: ['hi', 'en-IN', 'en']
        };

        if (indianLangFallbacks[langCode]) {
            for (const fallbackLang of indianLangFallbacks[langCode]) {
                if (this.voices[fallbackLang]?.length > 0) {
                    return this.voices[fallbackLang][0];
                }
            }
        }

        // Final fallback to any English voice
        return this.voices['en']?.[0] || this.synth.getVoices()[0];
    },

    splitTextByLanguage(text) {
        // Split text into sentences using regex that handles multiple sentence endings
        const sentenceRegex = /[^.!?]+[.!?]+/g;
        const sentences = text.match(sentenceRegex) || [text];
        
        const segments = [];
        
        sentences.forEach(sentence => {
            // Determine the dominant language of the entire sentence
            let dominantLang = this.detectDominantLanguage(sentence);
            segments.push({
                text: sentence.trim(),
                lang: dominantLang
            });
        });

        return segments;
    },

    detectDominantLanguage(text) {
        const langScores = {};
        
        // Count characters for each language
        for (const char of text) {
            const charLang = this.detectLanguage(char);
            langScores[charLang] = (langScores[charLang] || 0) + 1;
        }
        
        // Find language with highest score
        let dominantLang = 'en';
        let maxScore = 0;
        
        for (const [lang, score] of Object.entries(langScores)) {
            if (score > maxScore) {
                maxScore = score;
                dominantLang = lang;
            }
        }
        
        return dominantLang;
    },

    speak(text) {
        if (!text || this.isSpeaking) return;
        
        try {
            this.stop();
            
            const segments = this.splitTextByLanguage(text);
            console.log('Speech segments:', segments);

            segments.forEach((segment, index) => {
                const utterance = new SpeechSynthesisUtterance(segment.text);
                const voice = this.getBestVoice(segment.lang);
                
                if (!voice) {
                    console.error('No voice found for language:', segment.lang);
                    return;
                }

                utterance.voice = voice;
                utterance.lang = voice.lang;
                utterance.rate = 0.9; // Slightly slower for better clarity
                utterance.pitch = 1.0;
                utterance.volume = 1.0;

                // Add natural pauses between sentences
                if (index > 0) {
                    const pause = new SpeechSynthesisUtterance('.');
                    pause.volume = 0;
                    pause.rate = 0.1; // Creates a brief pause
                    this.synth.speak(pause);
                }

                // Handle state for first and last segments
                if (index === 0) {
                    utterance.onstart = () => {
                        this.isSpeaking = true;
                        this.updateButtonState(true);
                    };
                }
                
                if (index === segments.length - 1) {
                    utterance.onend = () => {
                        this.isSpeaking = false;
                        this.updateButtonState(false);
                    };
                }

                utterance.onerror = (event) => {
                    console.error('Speech error:', event);
                    this.isSpeaking = false;
                    this.updateButtonState(false);
                };

                this.synth.speak(utterance);
            });
        } catch (error) {
            console.error('Speech error:', error);
            this.isSpeaking = false;
            this.updateButtonState(false);
        }
    },

    stop() {
        if (this.synth && this.isSpeaking) {
            this.synth.cancel();
            this.isSpeaking = false;
            this.updateButtonState(false);
        }
    },

    updateButtonState(active) {
        const speakerBtn = document.getElementById('speak-toggle');
        if (!speakerBtn) return;

        const icon = speakerBtn.querySelector('i');
        speakerBtn.classList.toggle('active', active);
        icon.className = active ? 'fas fa-volume-up' : 'fas fa-volume-mute';
    },

    toggleSpeech() {
        if (this.isSpeaking) {
            this.stop();
            return;
        }

        const messages = document.querySelectorAll('.chat-bubble.ai');
        if (messages.length > 0) {
            const lastMessage = messages[messages.length - 1];
            this.speak(lastMessage.textContent);
        }
    },

    reset() {
        this.stop();
        this.isSpeaking = false;
        const speakerBtn = document.getElementById('speak-toggle');
        if (speakerBtn) {
            speakerBtn.classList.remove('active');
            const icon = speakerBtn.querySelector('i');
            if (icon) icon.className = 'fas fa-volume-mute';
        }
    }
};

// Update initialization sequence
document.addEventListener('DOMContentLoaded', async function() {
    // Initialize speech system first
    speechManager.init();

    // Initialize existing components
    await initializeComponents({
        email: localStorage.getItem('userEmail'),
        name: localStorage.getItem('userName')
    });

    // Update addChatBubble to handle speech
    const originalAddChatBubble = addChatBubble;
    addChatBubble = function(sender, message) {
        originalAddChatBubble(sender, message);
        
        if (sender === 'ai' && document.getElementById('speak-toggle').classList.contains('active')) {
            speechManager.speak(message);
        }
    };

    // Add speech stop to new chat function
    const originalStartNewChat = startNewChat;
    startNewChat = function() {
        speechManager.stop();
        originalStartNewChat();
    };

    // ...rest of your existing initialization code...
});

// Update existing resetChat function
function resetChat() {
    // Stop any ongoing speech
    speechManager.stop();
    
    conversationContext.clear();
    currentConversationId = null;
    
    const chatBubbles = document.querySelector('.chat-bubbles-container');
    const chatInput = document.querySelector('.chat-input');
    const title = document.querySelector('.title');
    const bgOverlay = document.querySelector('.bg-overlay');
    const modelContainer = document.getElementById('model-container');
    
    // Close history panel if open
    const historyPanel = document.querySelector('.history-panel');
    const backdrop = document.querySelector('.panel-backdrop');
    historyPanel.classList.remove('show');
    backdrop.classList.remove('show');
    
    // Reset model position to initial state
    if (modelContainer) {
        // Remove any existing messages
        const existingMessage = modelContainer.querySelector('.model-message');
        if (existingMessage) {
            gsap.to(existingMessage, {
                opacity: 0,
                y: -10,
                duration: 0.3,
                ease: "power2.in",
                onComplete: () => existingMessage.remove()
            });
        }

        // Animate model back to initial position
        gsap.to(modelContainer, {
            right: '-3%', // Initial right position
            left: 'auto',  // Reset left position
            top: '50%',
            duration: 0.6,
            ease: "power2.inOut",
            onStart: () => {
                modelContainer.style.transition = 'none';
                modelContainer.style.transform = 'translateY(-50%)';
            },
            onComplete: () => {
                // Add greeting message after model position reset
                addGreetingMessage(modelContainer);
            }
        });
    }
    
    chatBubbles.innerHTML = '';
    chatInput.value = '';
    chatInput.style.height = '40px';
    
    title.classList.remove('title-animate');
    title.style.pointerEvents = 'none';
    title.style.cursor = 'default';
    chatInput.classList.remove('chat-input-animate');
    bgOverlay.classList.remove('show');
    
    chatInput.focus();
}

// Add helper function to create greeting message
function addGreetingMessage(modelContainer) {
    // Remove any existing greeting messages first
    const existingGreetings = modelContainer.querySelectorAll('.model-message.greeting');
    existingGreetings.forEach(greeting => {
        greeting.remove();
    });
    
    const userName = localStorage.getItem('userName') || 'User';
    const messages = [
        `Hi ${userName}! How can I assist you today?`,
        `Welcome back ${userName}! Ready to help!`,
        `Hello ${userName}! Let's work together!`,
        `Great to see you ${userName}! Ask me anything!`
    ];
    
    const greeting = document.createElement('div');
    greeting.className = 'model-message greeting';
    greeting.textContent = messages[Math.floor(Math.random() * messages.length)];
    modelContainer.appendChild(greeting);
    
    // Fade in the greeting message
    gsap.fromTo(greeting, 
        { opacity: 0, x: -20 },
        { opacity: 1, x: 0, duration: 0.4, delay: 0.3 }
    );
}

// ...rest of existing resetChat code...

// Update initialization to handle new chat button correctly
document.addEventListener('DOMContentLoaded', function() {
    const newChatBtn = document.querySelector('.sidebarButton:first-child');
    if (newChatBtn) {
        // Remove any existing listeners
        const newBtn = newChatBtn.cloneNode(true);
        newChatBtn.parentNode.replaceChild(newBtn, newChatBtn);
        
        // Add new listener
        newBtn.addEventListener('click', () => {
            // Stop any ongoing speech first
            if (speechManager && speechManager.isSpeaking) {
                speechManager.stop();
                
                // Reset speaker button state
                const speakerBtn = document.getElementById('speak-toggle');
                if (speakerBtn) {
                    speakerBtn.classList.remove('active');
                    const icon = speakerBtn.querySelector('i');
                    icon.className = 'fas fa-volume-mute';
                }
            }
            startNewChat();
        });
    }
});

// Fix loadConversation to prevent duplicate messages
function loadConversation(conversation) {
    if (isProcessingInput) {
        if (!confirm('A response is being generated. Do you want to stop and load this conversation?')) {
            return;
        }
        if (window.currentApiController) {
            window.currentApiController.abort();
        }
        isProcessingInput = false;
        enableInput();
        removeLoadingMessage('loading-' + Date.now());
    }
    
    // Stop any ongoing speech
    if (speechManager && speechManager.isSpeaking) {
        speechManager.stop();
    }
    
    // Clear current chat and conversation context
    document.querySelector('.chat-bubbles-container').innerHTML = '';
    conversationContext.clear();
    
    // Set current conversation ID
    currentConversationId = conversation.id;
    
    // Move model and handle greeting message
    const modelContainer = document.getElementById('model-container');
    const greetingMessage = modelContainer.querySelector('.model-message.greeting');
    
    if (modelContainer) {
        modelContainer.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
        modelContainer.style.right = '-10';
        modelContainer.style.left = '5%';
        modelContainer.style.transform = 'translateY(-50%)';
        
        if (greetingMessage) {
            gsap.to(greetingMessage, {
                opacity: 0,
                duration: 0.3,
                onComplete: () => greetingMessage.remove()
            });
        }
    }
    
    // Load messages one by one to ensure correct order
    conversation.messages.forEach((msg, index) => {
        setTimeout(() => {
            addChatBubble(msg.sender, msg.message);
        }, index * 100);
    });
    
    animateTitleAndTextbox();
}

// ...existing code...

// Update page load handler
window.addEventListener('load', function() {
    speechManager.reset();
});

// Update beforeunload handler
window.addEventListener('beforeunload', function() {
    speechManager.reset();
});

// ...existing code...

// Add page refresh and visibility change handlers
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
        speechManager?.reset();
    }
});

window.addEventListener('beforeunload', () => {
    speechManager?.reset();
});