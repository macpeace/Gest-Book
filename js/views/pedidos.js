function normalizeText(value = '') {
    return String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
}

async function renderEstadoPedidos() {
    const state = viewStates.estado_pedidos;
    state.filters = state.filters || {};
    state.currentPage = state.currentPage || 1;

    mainContainer.innerHTML = `
        <div class="module-card">
            <div class="module-header">
                <h2>Estado dos Pedidos por Aluno</h2>
            </div>
            <div class="module-content">
                <form id="filter-form" class="form-grid" style="grid-template-columns: 1fr 1fr 1fr 1fr auto;">
                    <div class="form-group">
                        <label>Nome Aluno:</label>
                        <input type="text" name="nome" value="${state.filters.nome || ''}">
                    </div>

                    <div class="form-group">
                        <label>NIF:</label>
                        <input type="text" name="nif" value="${state.filters.nif || ''}">
                    </div>

                    <div class="form-group">
                        <label>Contacto:</label>
                        <input type="text" name="contacto" value="${state.filters.contacto || ''}">
                    </div>

                    <div class="form-group">
                        <label>Estado:</label>
                        <select name="estado">
                            <option value="Prioritários">Prioritários</option>
                            <option value="Todos">Todos</option>
                            <option value="COMPLETO">COMPLETO</option>
                            <option value="INCOMPLETO">INCOMPLETO</option>
                            <option value="EM ENCOMENDA">EM ENCOMENDA</option>
                            <option value="PENDENTE">PENDENTE</option>
                            <option value="FECHADO">FECHADO</option>
                            <option value="Sem Pedidos">Sem Pedidos</option>
                        </select>
                    </div>

                    <div class="form-actions">
                        <button type="submit" class="btn">Filtrar</button>
                        <button type="button" id="clear-filters" class="btn btn-secondary">Limpar</button>
                    </div>
                </form>
            </div>
        </div>

        <div class="module-card">
            <div class="module-content">
                <table class="styled-table">
                    <thead>
                        <tr>
                            <th>Aluno</th>
                            <th>NIF</th>
                            <th>Contacto</th>
                            <th>Estado</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody id="estado-pedidos-body"></tbody>
                </table>
                <div id="pagination-controls" class="pagination-controls no-print"></div>
            </div>
        </div>
    `;

    const renderTable = () => {
        const statusOrder = {
            COMPLETO: 1,
            INCOMPLETO: 2,
            'EM ENCOMENDA': 3,
            PENDENTE: 4,
            FECHADO: 5,
            'Sem Pedidos': 6
        };

        const defaultStatuses = ['COMPLETO', 'INCOMPLETO', 'EM ENCOMENDA'];

        const estadoFiltroRaw = state.filters.estado || 'Prioritários';
        const estadoFiltroNorm = normalizeText(estadoFiltroRaw);

        let filteredAlunos = cache.alunos
            .map((aluno) => ({ aluno, status: getAlunoStatus(aluno.id) }))
            .filter(({ status }) => {
                const statusText = status?.text || '';
                const statusNorm = normalizeText(statusText);

                if (estadoFiltroNorm === normalizeText('Prioritários')) {
                    return defaultStatuses.some((s) => normalizeText(s) === statusNorm);
                }

                if (estadoFiltroNorm === normalizeText('Todos')) {
                    return true;
                }

                return statusNorm === estadoFiltroNorm;
            })
            .filter(({ aluno }) => {
                const nomeFiltro = normalizeText(state.filters.nome || '');
                const nifFiltro = normalizeText(state.filters.nif || '');
                const contactoFiltro = normalizeText(state.filters.contacto || '');

                const alunoNome = normalizeText(aluno.nome || '');
                const alunoNif = normalizeText(aluno.nif || '');
                const alunoContacto = normalizeText(aluno.contacto || '');

                const matchNome = !nomeFiltro || alunoNome.includes(nomeFiltro);
                const matchNif = !nifFiltro || alunoNif.includes(nifFiltro);
                const matchContacto = !contactoFiltro || alunoContacto.includes(contactoFiltro);

                return matchNome && matchNif && matchContacto;
            })
            .sort((a, b) => {
                const orderA = statusOrder[a.status.text] || 99;
                const orderB = statusOrder[b.status.text] || 99;

                if (orderA !== orderB) return orderA - orderB;
                return (a.aluno.nome || '').localeCompare(b.aluno.nome || '');
            });

        const totalItems = filteredAlunos.length;
        const paginatedAlunos = filteredAlunos.slice(
            (state.currentPage - 1) * ITEMS_PER_PAGE,
            state.currentPage * ITEMS_PER_PAGE
        );

        document.getElementById('estado-pedidos-body').innerHTML = paginatedAlunos
            .map(({ aluno, status }) => `
                <tr>
                    <td>${aluno.nome}</td>
                    <td>${aluno.nif || ''}</td>
                    <td>${aluno.contacto || ''}</td>
                    <td>
                        <span class="status-pill ${status.class}">${status.text}</span>
                    </td>
                    <td class="action-buttons">
                        <button
                            class="btn btn-info"
                            data-action="navigate"
                            data-view="ficha_aluno"
                            data-payload="${aluno.id}"
                        >
                            Ver Ficha
                        </button>
                    </td>
                </tr>
            `)
            .join('');

        renderPagination('pagination-controls', state, totalItems, renderTable);
    };

    if (state.filters.estado) {
        document.querySelector('#filter-form select[name="estado"]').value = state.filters.estado;
    }

    document.getElementById('filter-form').onsubmit = (e) => {
        e.preventDefault();
        state.filters = Object.fromEntries(new FormData(e.target));
        state.currentPage = 1;
        renderTable();
    };

    document.getElementById('clear-filters').onclick = () => {
        state.filters = {};
        state.currentPage = 1;
        document.getElementById('filter-form').reset();
        renderTable();
    };

    renderTable();
}