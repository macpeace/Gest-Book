async function renderLivros() {
    const state = viewStates.livros;

    mainContainer.innerHTML = `
        <div class="module-card">
            <div class="module-header">
                <h2>Gestão de Livros</h2>
            </div>
            <div class="module-content">
                <form id="livro-form" class="form-grid" style="grid-template-columns: 2fr 1.5fr 1fr 1fr 1fr; gap: 1rem 1.5rem;">
                    <input type="hidden" name="id">

                    <div class="form-group" style="grid-column: 1 / 3;">
                        <label>Nome:</label>
                        <input type="text" name="nome" required>
                    </div>

                    <div class="form-group" style="grid-column: 3 / 4;">
                        <label>Ano Lectivo:</label>
                        <select name="ano" required>${getAnoOptions()}</select>
                    </div>

                    <div class="form-group" style="grid-column: 4 / 5;">
                        <label>Fornecedor:</label>
                        <select name="fornecedorId">
                            <option value="">Nenhum</option>
                            ${[...cache.fornecedores]
                                .sort((a, b) => a.nome.localeCompare(b.nome))
                                .map((f) => `<option value="${f.id}">${f.nome}</option>`)
                                .join('')}
                        </select>
                    </div>

                    <div class="form-group" style="grid-column: 5 / 6;">
                        <label>Tipo:</label>
                        <select name="tipo">
                            <option>Manual</option>
                            <option>Ficha</option>
                        </select>
                    </div>

                    <div class="form-group" style="grid-column: 1 / 3;">
                        <label>ISBN:</label>
                        <input type="text" name="isbn" maxlength="13">
                    </div>

                    <div class="form-group" style="grid-column: 1 / 3;">
                        <label>CDPE:</label>
                        <input type="text" name="cdpe" maxlength="5">
                    </div>

                    <div class="form-actions" style="grid-column: 3 / 6; padding-top: 0;">
                        <button type="submit" class="btn btn-primary">Salvar</button>
                        <button type="button" id="clear-livro-form" class="btn btn-secondary">Novo</button>
                    </div>
                </form>
            </div>
        </div>

        <div class="module-card">
            <div class="tabs no-print" style="margin-top: 20px;">
                <button class="tab-button ${state.activeTab === 'Manual' ? 'active' : ''}" data-tab="Manual">Manuais</button>
                <button class="tab-button ${state.activeTab === 'Ficha' ? 'active' : ''}" data-tab="Ficha">Fichas</button>
            </div>

            <div class="module-content" style="padding-bottom: 0;">
                <form id="livro-filter-form" class="form-grid" style="grid-template-columns: 2fr 1fr 1fr 1fr auto; padding-bottom: 1rem;">
                    <div class="form-group">
                        <label>Nome:</label>
                        <input type="text" name="nome" value="${state.filters.nome || ''}">
                    </div>

                    <div class="form-group">
                        <label>Ano:</label>
                        <select name="ano">
                            <option value="">Todos</option>
                            ${getAnoOptions(state.filters.ano)}
                        </select>
                    </div>

                    <div class="form-group">
                        <label>ISBN:</label>
                        <input type="text" name="isbn" value="${state.filters.isbn || ''}">
                    </div>

                    <div class="form-group">
                        <label>CDPE:</label>
                        <input type="text" name="cdpe" value="${state.filters.cdpe || ''}">
                    </div>

                    <div class="form-actions">
                        <button type="submit" class="btn">Filtrar</button>
                        <button type="button" id="clear-livro-filters" class="btn btn-secondary">Limpar</button>
                    </div>
                </form>
            </div>

            <div class="module-content">
                <table class="styled-table">
                    <thead>
                        <tr>
                            <th>Nome</th>
                            <th>ISBN</th>
                            <th>CDPE</th>
                            <th>Ano</th>
                            <th>Fornecedor</th>
                            <th class="no-print">Ações</th>
                        </tr>
                    </thead>
                    <tbody id="livros-table-body"></tbody>
                </table>
                <div id="pagination-controls" class="pagination-controls no-print"></div>
            </div>
        </div>
    `;

    const form = document.getElementById('livro-form');
    const isbnInput = form.elements.isbn;
    const cdpeInput = form.elements.cdpe;

    const resetLivroForm = () => {
        form.reset();

        if (form.elements.id) {
            form.elements.id.value = '';
        }

        form.elements.ano.innerHTML = getAnoOptions();
        form.elements.tipo.value = state.activeTab || 'Manual';
    };

    isbnInput.addEventListener('input', () => {
        const isbn = isbnInput.value.replace(/\D/g, '');
        if (isbn.length === 13) {
            cdpeInput.value = isbn.slice(7, 12);
        }
    });

    const renderTable = () => {
        const filteredLivros = cache.livros
            .filter((livro) =>
                (livro.tipo || 'Manual') === state.activeTab &&
                (!state.filters.nome || livro.nome.toLowerCase().includes(state.filters.nome.toLowerCase())) &&
                (!state.filters.ano || String(livro.ano) === String(state.filters.ano)) &&
                (!state.filters.isbn || (livro.isbn && livro.isbn.includes(state.filters.isbn))) &&
                (!state.filters.cdpe || (livro.cdpe && livro.cdpe.includes(state.filters.cdpe)))
            )
            .sort((a, b) => a.nome.localeCompare(b.nome));

        const totalItems = filteredLivros.length;
        const paginatedLivros = filteredLivros.slice(
            (state.currentPage - 1) * ITEMS_PER_PAGE,
            state.currentPage * ITEMS_PER_PAGE
        );

        document.getElementById('livros-table-body').innerHTML = paginatedLivros.map((livro) => `
            <tr>
                <td>${livro.nome}</td>
                <td>${livro.isbn || ''}</td>
                <td>${livro.cdpe || ''}</td>
                <td>${livro.ano ? (livro.ano === 'Profissional' ? 'Prof.' : `${livro.ano}º`) : ''}</td>
                <td>${(findFornecedorById(livro.fornecedorId) || { nome: '' }).nome}</td>
                <td class="action-buttons no-print">
                    <button class="btn btn-info edit-btn" data-id="${livro.id}">Editar</button>
                    <button class="btn btn-danger delete-btn" data-id="${livro.id}">Apagar</button>
                </td>
            </tr>
        `).join('');

        renderPagination('pagination-controls', state, totalItems, renderTable);
    };

    form.onsubmit = async (e) => {
        e.preventDefault();

        try {
            const data = Object.fromEntries(new FormData(form));

            if (data.id) {
                await livrosDB.update(data.id, data);
            } else {
                await livrosDB.insert(data);
            }

            state.activeTab = data.tipo || 'Manual';
            resetLivroForm();
            await loadCache();
            await render();
        } catch (err) {
            console.error(err);
            alert(GENERIC_ERROR_MSG);
        }
    };

    document.getElementById('clear-livro-form').onclick = () => {
        resetLivroForm();
    };

    document.querySelector('.tabs').onclick = (e) => {
        if (e.target.dataset.tab) {
            state.activeTab = e.target.dataset.tab;
            state.currentPage = 1;
            resetLivroForm();
            render();
        }
    };

    document.getElementById('livro-filter-form').onsubmit = (e) => {
        e.preventDefault();
        state.filters = Object.fromEntries(new FormData(e.target));
        state.currentPage = 1;
        renderTable();
    };

    document.getElementById('clear-livro-filters').onclick = () => {
        state.filters = {};
        state.currentPage = 1;
        document.getElementById('livro-filter-form').reset();
        renderTable();
    };

    document.getElementById('livros-table-body').onclick = async (e) => {
        const editBtn = e.target.closest('.edit-btn');
        if (editBtn) {
            const livro = findLivroById(editBtn.dataset.id);

            if (livro) {
                form.elements.id.value = livro.id;
                form.elements.nome.value = livro.nome || '';
                form.elements.ano.innerHTML = getAnoOptions(livro.ano);
                form.elements.fornecedorId.value = livro.fornecedorId || '';
                form.elements.tipo.value = livro.tipo || 'Manual';
                form.elements.isbn.value = livro.isbn || '';
                form.elements.cdpe.value = livro.cdpe || '';
                form.scrollIntoView({ behavior: 'smooth' });
            }

            return;
        }

        const deleteBtn = e.target.closest('.delete-btn');
		if (deleteBtn) {
			const ok = await showConfirm("Tem a certeza?", "Apagar Livro");

			if (ok) {
				try {
					await livrosDB.delete(Number(deleteBtn.dataset.id));
					resetLivroForm();
					await loadCache();
					await render();
				} catch (err) {
					console.error(err);
					await showAlert(GENERIC_ERROR_MSG, "Erro");
				}
			}
		}
    };

    resetLivroForm();
    renderTable();
}