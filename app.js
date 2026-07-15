document.addEventListener('DOMContentLoaded', async () => {
    // DOM Elements
    const btnCompany = document.getElementById('btn-company');
    const btnTopic = document.getElementById('btn-topic');
    const searchInput = document.getElementById('search-input');
    const selectionList = document.getElementById('selection-list');
    const problemsGrid = document.getElementById('problems-grid');
    const currentSelectionTitle = document.getElementById('current-selection-title');
    const problemCount = document.getElementById('problem-count');
    const controlsToolbar = document.getElementById('controls-toolbar');
    const filterDifficulty = document.getElementById('filter-difficulty');
    const sortBy = document.getElementById('sort-by');
    const filterSolved = document.getElementById('filter-solved');
    const solvedCount = document.getElementById('solved-count');
    const totalCount = document.getElementById('total-count');
    const solvedStats = document.getElementById('solved-stats');
    const solvedProgressFill = document.getElementById('solved-progress-fill');
    const filterTopic = document.getElementById('filter-topic');
    const topicFilterGroup = document.getElementById('topic-filter-group');

    // App State
    let data = { problems: [], companies: [], topics: [] };
    let currentView = 'company'; // 'company' or 'topic'
    let currentSelection = null; // currently selected company or topic
    let searchQuery = '';
    let currentDifficulty = 'all';
    let currentSort = 'title-asc';
    let currentSolvedFilter = 'all'; // 'all', 'solved', 'unsolved'
    let currentTopicFilter = 'all'; // only active in company view

    // Solved state (persisted in localStorage)
    const SOLVED_KEY = 'lc_solved_problems';
    function getSolvedSet() {
        try {
            return new Set(JSON.parse(localStorage.getItem(SOLVED_KEY) || '[]'));
        } catch { return new Set(); }
    }
    function saveSolved(solvedSet) {
        localStorage.setItem(SOLVED_KEY, JSON.stringify([...solvedSet]));
    }
    function toggleSolved(id) {
        const solved = getSolvedSet();
        if (solved.has(id)) {
            solved.delete(id);
        } else {
            solved.add(id);
        }
        saveSolved(solved);
    }

    // Extract a stable unique ID from the problem's LeetCode link slug
    function getProblemId(problem) {
        try {
            const url = new URL(problem.link);
            // e.g. /problems/two-sum → 'two-sum'
            return url.pathname.replace(/\/+$/,'').split('/').pop();
        } catch {
            return problem.title; // fallback to title if URL is malformed
        }
    }

    // Load Data
    try {
        const response = await fetch('data.json');
        data = await response.json();
        
        // Initial render
        renderSidebar();
    } catch (error) {
        console.error('Error loading data:', error);
        selectionList.innerHTML = `<div class="list-item" style="color: var(--diff-hard);">Failed to load data. Ensure data.json exists.</div>`;
    }

    // Event Listeners
    btnCompany.addEventListener('click', () => switchView('company'));
    btnTopic.addEventListener('click', () => switchView('topic'));
    
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase();
        renderSidebar();
    });

    filterDifficulty.addEventListener('change', (e) => {
        currentDifficulty = e.target.value;
        if (currentSelection) renderProblems(currentSelection);
    });

    sortBy.addEventListener('change', (e) => {
        currentSort = e.target.value;
        if (currentSelection) renderProblems(currentSelection);
    });

    filterSolved.addEventListener('change', (e) => {
        currentSolvedFilter = e.target.value;
        if (currentSelection) renderProblems(currentSelection);
    });

    filterTopic.addEventListener('change', (e) => {
        currentTopicFilter = e.target.value;
        if (currentSelection) renderProblems(currentSelection);
    });

    // Core Functions
    function switchView(view) {
        if (currentView === view) return;
        currentView = view;
        currentSelection = null;
        searchQuery = '';
        searchInput.value = '';
        currentSolvedFilter = 'all';
        filterSolved.value = 'all';
        currentTopicFilter = 'all';
        filterTopic.value = 'all';
        // Hide topic filter when not in company view
        topicFilterGroup.style.display = 'none';
        
        // Update toggles
        if (view === 'company') {
            btnCompany.classList.add('active');
            btnTopic.classList.remove('active');
        } else {
            btnTopic.classList.add('active');
            btnCompany.classList.remove('active');
        }
        
        // Reset main view
        currentSelectionTitle.textContent = `Select a ${view === 'company' ? 'Company' : 'Topic'}`;
        problemCount.textContent = '0';
        problemsGrid.innerHTML = `<div class="empty-state">Please select a ${view === 'company' ? 'company' : 'topic'} from the sidebar to view problems.</div>`;
        controlsToolbar.style.display = 'none';
        
        renderSidebar();
    }

    function renderSidebar() {
        const items = currentView === 'company' ? data.companies : data.topics;
        
        // Filter based on search
        const filteredItems = items.filter(item => item.toLowerCase().includes(searchQuery));
        
        selectionList.innerHTML = '';
        
        if (filteredItems.length === 0) {
            selectionList.innerHTML = `<div class="list-item" style="text-align:center;">No results found</div>`;
            return;
        }

        const fragment = document.createDocumentFragment();
        
        filteredItems.forEach(item => {
            const div = document.createElement('div');
            div.className = `list-item ${currentSelection === item ? 'selected' : ''}`;
            
            // Format name nicely
            const nameSpan = document.createElement('span');
            nameSpan.textContent = item;
            div.appendChild(nameSpan);
            
            // Count how many problems
            const count = countProblems(item, currentView);
            const countBadge = document.createElement('span');
            countBadge.style.fontSize = '0.75rem';
            countBadge.style.opacity = '0.7';
            countBadge.textContent = count;
            div.appendChild(countBadge);

            div.addEventListener('click', () => selectItem(item));
            fragment.appendChild(div);
        });
        
        selectionList.appendChild(fragment);
    }

    function countProblems(name, type) {
        if (type === 'company') {
            return data.problems.filter(p => p.companies.includes(name)).length;
        } else {
            return data.problems.filter(p => p.topics.includes(name)).length;
        }
    }

    function selectItem(name) {
        currentSelection = name;
        currentTopicFilter = 'all'; // reset topic filter on new company/topic selection
        filterTopic.value = 'all';
        renderSidebar(); // to update selected class

        currentSelectionTitle.textContent = name;
        controlsToolbar.style.display = 'flex';

        // Populate topic filter only in company view
        if (currentView === 'company') {
            topicFilterGroup.style.display = 'flex';
            populateTopicFilter(name);
        } else {
            topicFilterGroup.style.display = 'none';
        }

        renderProblems(name);
    }

    function populateTopicFilter(companyName) {
        // Collect all unique topics from problems belonging to this company
        const companyProblems = data.problems.filter(p => p.companies.includes(companyName));
        const topicSet = new Set();
        companyProblems.forEach(p => p.topics && p.topics.forEach(t => topicSet.add(t)));
        const sortedTopics = [...topicSet].sort();

        filterTopic.innerHTML = `<option value="all">All Topics</option>`;
        sortedTopics.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t;
            opt.textContent = t;
            filterTopic.appendChild(opt);
        });
    }

    function renderProblems(name) {
        let problems = [];
        if (currentView === 'company') {
            problems = data.problems.filter(p => p.companies.includes(name));
        } else {
            problems = data.problems.filter(p => p.topics.includes(name));
        }
        
        // Filter by difficulty
        if (currentDifficulty !== 'all') {
            problems = problems.filter(p => p.difficulty.toLowerCase() === currentDifficulty);
        }

        // Filter by topic (only in company view)
        if (currentView === 'company' && currentTopicFilter !== 'all') {
            problems = problems.filter(p => p.topics && p.topics.includes(currentTopicFilter));
        }

        // Sort
        problems.sort((a, b) => {
            if (currentSort === 'title-asc') {
                return a.title.localeCompare(b.title);
            } else if (currentSort === 'title-desc') {
                return b.title.localeCompare(a.title);
            } else if (currentSort === 'difficulty-asc' || currentSort === 'difficulty-desc') {
                const diffMap = { 'EASY': 1, 'MEDIUM': 2, 'HARD': 3 };
                const diffA = diffMap[a.difficulty.toUpperCase()] || 0;
                const diffB = diffMap[b.difficulty.toUpperCase()] || 0;
                
                if (diffA !== diffB) {
                    return currentSort === 'difficulty-asc' ? diffA - diffB : diffB - diffA;
                }
                // Fallback to title
                return a.title.localeCompare(b.title);
            }
            return 0;
        });
        
        // Apply solved filter
        const solved = getSolvedSet();
        if (currentSolvedFilter === 'solved') {
            problems = problems.filter(p => solved.has(getProblemId(p)));
        } else if (currentSolvedFilter === 'unsolved') {
            problems = problems.filter(p => !solved.has(getProblemId(p)));
        }

        // Update progress counter & progress bar
        const solvedInView = problems.filter(p => solved.has(getProblemId(p))).length;
        problemCount.textContent = problems.length;
        solvedCount.textContent = solvedInView;
        totalCount.textContent = problems.length;
        solvedStats.style.display = problems.length > 0 ? 'flex' : 'none';
        const pct = problems.length > 0 ? (solvedInView / problems.length) * 100 : 0;
        solvedProgressFill.style.width = `${pct}%`;

        problemsGrid.innerHTML = '';
        
        if (problems.length === 0) {
            problemsGrid.innerHTML = `<div class="empty-state">No problems found for ${name}.</div>`;
            return;
        }

        const fragment = document.createDocumentFragment();
        
        problems.forEach((problem, index) => {
            const isSolved = solved.has(getProblemId(problem));

            const card = document.createElement('div');
            card.className = `problem-card ${isSolved ? 'is-solved' : ''}`;
            card.style.animationDelay = `${Math.min(index * 0.05, 0.5)}s`;
            
            const difficultyClass = `diff-${problem.difficulty.toLowerCase()}`;
            
            // Checkbox — simple clickable div, no hidden input tricks
            const checkEl = document.createElement('div');
            checkEl.className = `solved-check${isSolved ? ' is-checked' : ''}`;
            checkEl.title = isSolved ? 'Mark as unsolved' : 'Mark as solved';
            if (isSolved) {
                checkEl.innerHTML = `<svg viewBox="0 0 12 10" fill="none"><polyline points="1,5 4.5,8.5 11,1" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
            }
            checkEl.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                toggleSolved(getProblemId(problem));
                renderProblems(name);
            });

            // Card Header
            const header = document.createElement('div');
            header.className = 'card-header';

            const titleLink = document.createElement('a');
            titleLink.href = problem.link;
            titleLink.target = '_blank';
            titleLink.className = 'problem-title-link';

            const title = document.createElement('div');
            title.className = 'problem-title';
            title.textContent = problem.title;

            titleLink.appendChild(title);

            const badge = document.createElement('div');
            badge.className = `difficulty-badge ${difficultyClass}`;
            badge.textContent = problem.difficulty;
            
            header.appendChild(checkEl);
            header.appendChild(titleLink);
            header.appendChild(badge);
            card.appendChild(header);
            
            // Topics
            if (problem.topics && problem.topics.length > 0) {
                const topicsContainer = document.createElement('div');
                topicsContainer.className = 'card-topics';
                
                const displayTopics = problem.topics.slice(0, 3);
                displayTopics.forEach(t => {
                    const tag = document.createElement('span');
                    tag.className = 'topic-tag';
                    tag.textContent = t;
                    topicsContainer.appendChild(tag);
                });
                
                if (problem.topics.length > 3) {
                    const moreTag = document.createElement('span');
                    moreTag.className = 'topic-tag';
                    moreTag.textContent = `+${problem.topics.length - 3}`;
                    topicsContainer.appendChild(moreTag);
                }
                
                card.appendChild(topicsContainer);
            }
            
            fragment.appendChild(card);
        });
        
        problemsGrid.appendChild(fragment);
    }
});
