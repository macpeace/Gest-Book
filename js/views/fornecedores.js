async function renderFornecedores() {
    mainContainer.innerHTML = `
        <div class="module-card">
            <div class="module-header">
                <h2>Gestão de Fornecedores</h2>
            </div>
            <div class="module-content">
                <form id="fornecedor-form" class="form-grid">
                    <input type="hidden" name="id">

                    <div class="form-group">
                        <label>Nome:</label>
                        <input type="text" name="nome" required>
                    </div>

                    <div class="form-group">
                        <label>NIF:</label>
                        <input type="text" name="nif">
                    </div>

                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary">Salvar</button>
                    </div>
                </form>
            </div>
        </div>

        <div class="module-card">
            <div class="module-header">
                <h3>Lista de Fornecedores</h3>
            </div>
            <div class="module-content">
                <table class="styled-table">
                    <thead>
                        <tr>
                            <th>Nome</th>
                            <th>NIF</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody id="fornecedores-table-body"></tbody>
                </table>
            </div>
        </div>
    `;

    const tableBody = document.getElementById('fornecedores-table-body');
    const form = document.getElementById('fornecedor-form');

    const renderTable = () => {
        tableBody.innerHTML = [...cache.fornecedores]
            .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
            .map((fornecedor) => `
                <tr>
                    <td>${fornecedor.nome || ''}</td>
                    <td>${fornecedor.nif || ''}</td>
                    <td class="action-buttons">
                        <button class="btn btn-info edit-btn" data-id="${fornecedor.id}">Editar</button>
                        <button class="btn btn-danger delete-btn" data-id="${fornecedor.id}">Apagar</button>
                    </td>
                </tr>
            `)
            .join('');
    };

    const resetFornecedorForm = () => {
        form.reset();
        if (form.elements.id) form.elements.id.value = '';
    };

    renderTable();

    form.onsubmit = async (e) => {
        e.preventDefault();

        try {
            const data = Object.fromEntries(new FormData(form));

            data.nome = String(data.nome || '').trim();
            data.nif = String(data.nif || '').trim();

            if (!data.nome) {
                await showAlert("O nome do fornecedor é obrigatório.", "Aviso");
                return;
            }

            const nomeNormalizado = data.nome.toLowerCase();
            const idAtual = data.id ? Number(data.id) : null;

            const nomeDuplicado = cache.fornecedores.some((f) =>
                String(f.nome || '').trim().toLowerCase() === nomeNormalizado &&
                (idAtual === null || !sameId(f.id, idAtual))
            );

            if (nomeDuplicado) {
                await showAlert("Já existe um fornecedor com esse nome.", "Aviso");
                return;
            }

            if (!data.id) {
                delete data.id;
                await fornecedoresDB.insert(data);
            } else {
                await fornecedoresDB.update(Number(data.id), data);
            }

            resetFornecedorForm();
            await loadCache();
            await render();

        } catch (err) {
            console.error(err);
            await showAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    tableBody.onclick = async (e) => {
        const editBtn = e.target.closest('.edit-btn');
        if (editBtn) {
            const fornecedor = findFornecedorById(Number(editBtn.dataset.id));
            if (fornecedor) {
                form.elements.id.value = fornecedor.id;
                form.elements.nome.value = fornecedor.nome || '';
                form.elements.nif.value = fornecedor.nif || '';
                form.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            return;
        }

        const deleteBtn = e.target.closest('.delete-btn');
        if (deleteBtn) {
            const fornecedorId = Number(deleteBtn.dataset.id);

            const temLivrosAssociados = cache.livros.some((l) => sameId(l.fornecedorId, fornecedorId));
            if (temLivrosAssociados) {
                await showAlert("Não é possível apagar: existem livros associados a este fornecedor.", "Aviso");
                return;
            }

            const ok = await showConfirm("Tem a certeza que deseja apagar este fornecedor?", "Apagar Fornecedor");
            if (!ok) return;

            try {
                await fornecedoresDB.delete(fornecedorId);
                resetFornecedorForm();
                await loadCache();
                await render();
            } catch (err) {
                console.error(err);
                await showAlert(GENERIC_ERROR_MSG, "Erro");
            }
        }
    };
}