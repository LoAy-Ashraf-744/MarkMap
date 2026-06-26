export class TabsManager {
  constructor(state, interactions, container) {
    this.state = state;
    this.interactions = interactions;
    this.container = container; // tabs-container element
    this.listEl = this.container.querySelector('#tabs-list');
    this.newBtn = this.container.querySelector('#add-tab-btn') || this.container.querySelector('#add-map-btn');
    
    this.initEvents();
    this.render();
  }

  initEvents() {
    this.newBtn.addEventListener('click', () => {
      const name = `Map ${this.state.maps.length + 1}`;
      this.state.createNewMap(name);
    });
    
    this.listEl.addEventListener('click', (e) => {
      const tabEl = e.target.closest('.tab');
      if (!tabEl) return;
      const mapId = tabEl.dataset.id;
      
      if (e.target.classList.contains('tab-close')) {
        e.stopPropagation();
        if (confirm(`Delete map "${tabEl.querySelector('.tab-title').textContent}"?`)) {
          this.state.deleteMap(mapId);
        }
        return;
      }
      
      if (mapId !== this.state.activeMapId) {
        this.state.switchMap(mapId);
      }
    });
    
    this.listEl.addEventListener('dblclick', (e) => {
      const tabTitle = e.target.closest('.tab-title');
      if (!tabTitle) return;
      
      const tabEl = tabTitle.closest('.tab');
      this.startEditingTab(tabEl.dataset.id);
    });
  }

  startEditingTab(mapId) {
    const tabEl = this.listEl.querySelector(`.tab[data-id="${mapId}"]`);
    if (!tabEl || tabEl.classList.contains('is-editing')) return;
    
    const titleEl = tabEl.querySelector('.tab-title');
    const currentName = titleEl.textContent;
    tabEl.classList.add('is-editing');
    
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'tab-input';
    input.value = currentName;
    
    titleEl.innerHTML = '';
    titleEl.appendChild(input);
    input.focus();
    input.select();
    
    const commitRename = () => {
      if (!tabEl.classList.contains('is-editing')) return;
      tabEl.classList.remove('is-editing');
      const newName = input.value.trim() || currentName;
      if (newName !== currentName) {
        this.state.renameMap(mapId, newName);
      } else {
        titleEl.textContent = currentName;
      }
    };
    
    input.addEventListener('blur', commitRename);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitRename();
      }
      if (e.key === 'Escape') {
        input.value = currentName;
        commitRename();
      }
    });
  }

  render() {
    const activeId = this.state.activeMapId;
    const maps = this.state.maps;
    
    this.listEl.innerHTML = maps.map(map => `
      <div class="tab tab-item ${map.id === activeId ? 'is-active' : ''}" data-id="${map.id}">
        <span class="tab-title">${map.name}</span>
        ${maps.length > 1 ? '<span class="tab-close" title="Delete Map">&times;</span>' : ''}
      </div>
    `).join('');
  }
}
