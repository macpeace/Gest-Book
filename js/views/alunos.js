function normalizeEstado(estado = '') {
    return String(estado)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
}

function estadoEhAtribuido(estado = '') {
    return normalizeEstado(estado) === 'atribuido';
}

function getFornecedorNomeByLivroId(livroId) {
    const livro = findLivroById(livroId);
    if (!livro) return 'N/A';
    const fornecedor = findFornecedorById(livro.fornecedorId);
    return fornecedor?.nome || 'N/A';
}

async function renderAlunosList() {
    const state = viewStates.alunos;
    state.filters = state.filters || {};
    state.currentPage = state.currentPage || 1;

    mainContainer.innerHTML = `
        <div class="module-card">
            <div class="module-header">
                <h2>Gestão de Alunos</h2>
            </div>
            <div class="module-content">
                <form id="aluno-form">
                    <div class="form-grid" style="grid-template-columns: 2.5fr 1fr 1fr 1.5fr; gap: 1rem;">
                        <div class="form-group">
                            <label>Nome:</label>
                            <input type="text" name="nome" required placeholder="Novo aluno...">
                        </div>
                        <div class="form-group">
                            <label>NIF:</label>
                            <input type="text" name="nif">
                        </div>
                        <div class="form-group">
                            <label>Contacto:</label>
                            <input type="tel" name="contacto">
                        </div>
                        <div class="form-group">
                            <label>Ano:</label>
                            <select name="ano" required>${getAnoOptions()}</select>
                        </div>
                    </div>
                    <div class="form-actions" style="justify-content: flex-start; padding-top: 1rem;">
                        <button type="submit" class="btn btn-primary">Adicionar Aluno</button>
                    </div>
                </form>
            </div>
        </div>

        <div class="module-card">
            <div class="module-header">
                <h3>Lista de Alunos</h3>
            </div>
            <div class="module-content" style="padding-bottom: 0;">
                <form id="aluno-filter-form" class="form-grid" style="grid-template-columns: 1fr 1fr 1fr auto; padding-bottom: 1rem;">
                    <div class="form-group">
                        <label>Nome:</label>
                        <input type="text" name="nome" value="${state.filters.nome || ''}">
                    </div>
                    <div class="form-group">
                        <label>NIF:</label>
                        <input type="text" name="nif" value="${state.filters.nif || ''}">
                    </div>
                    <div class="form-group">
                        <label>Ano:</label>
                        <select name="ano">
                            <option value="">Todos</option>
                            ${getAnoOptions(state.filters.ano)}
                        </select>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn">Filtrar</button>
                        <button type="button" id="clear-aluno-filters" class="btn btn-secondary">Limpar</button>
                    </div>
                </form>
            </div>

            <div class="module-content">
                <table class="styled-table">
                    <thead>
                        <tr>
                            <th>Nome</th>
                            <th>Ano</th>
                            <th>Contacto</th>
                            <th>Nº Pedidos</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody id="alunos-table-body"></tbody>
                </table>
                <div id="pagination-controls" class="pagination-controls no-print"></div>
            </div>
        </div>
    `;

    const renderTable = () => {
        const hasFilters = Object.values(state.filters).some((f) => f);

        let alunosToShow = [...cache.alunos].sort((a, b) =>
            (b.createdAt || 'Z').localeCompare(a.createdAt || 'A')
        );

        if (hasFilters) {
            alunosToShow = alunosToShow.filter((aluno) => {
                const matchNome = !state.filters.nome || aluno.nome.toLowerCase().includes(state.filters.nome.toLowerCase());
                const matchNif = !state.filters.nif || (aluno.nif && aluno.nif.includes(state.filters.nif));
                const matchAno = !state.filters.ano || String(aluno.ano) === String(state.filters.ano);
                return matchNome && matchNif && matchAno;
            });
        } else {
            alunosToShow = alunosToShow.slice(0, 10);
        }

        const totalItems = alunosToShow.length;
        const paginatedAlunos = alunosToShow.slice(
            (state.currentPage - 1) * ITEMS_PER_PAGE,
            state.currentPage * ITEMS_PER_PAGE
        );

        document.getElementById('alunos-table-body').innerHTML = paginatedAlunos.map((aluno) => `
            <tr>
                <td>${aluno.nome}</td>
                <td>${aluno.ano === 'Profissional' ? 'Prof.' : `${aluno.ano}º`}</td>
                <td>${aluno.contacto || ''}</td>
                <td>${getPedidosByAlunoId(aluno.id).length}</td>
                <td class="action-buttons">
                    <button
                        class="btn btn-info"
                        data-action="navigate"
                        data-view="ficha_aluno"
                        data-payload="${aluno.id}"
                    >
                        Gerir Ficha
                    </button>
                </td>
            </tr>
        `).join('');

        renderPagination('pagination-controls', state, totalItems, renderTable);
    };

    if (state.filters.ano) {
        document.querySelector('#aluno-filter-form select[name="ano"]').value = state.filters.ano;
    }

    document.getElementById('aluno-form').onsubmit = async (e) => {
        e.preventDefault();

        try {
            await alunosDB.insert({
                ...Object.fromEntries(new FormData(e.target)),
                createdAt: new Date().toISOString()
            });

            e.target.reset();
            await loadCache();
            await render();
        } catch (err) {
            console.error(err);
            await showAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    document.getElementById('aluno-filter-form').onsubmit = (e) => {
        e.preventDefault();
        state.filters = Object.fromEntries(new FormData(e.target));
        state.currentPage = 1;
        renderTable();
    };

    document.getElementById('clear-aluno-filters').onclick = () => {
        state.filters = {};
        state.currentPage = 1;
        document.getElementById('aluno-filter-form').reset();
        renderTable();
    };

    renderTable();
}

async function renderFichaAluno(alunoId) {
    const aluno = findAlunoById(alunoId);

    if (!aluno) {
        await navigate('alunos');
        return;
    }

    aluno.encadernarManuais = !!aluno.encadernarManuais;
    aluno.encadernarFichas = !!aluno.encadernarFichas;

    const pedidosDoAluno = getPedidosByAlunoId(alunoId);
    const pedidosManuais = pedidosDoAluno.filter((p) => getLivroTipo(p.livroId) !== 'Ficha');
    const pedidosFichas = pedidosDoAluno.filter((p) => getLivroTipo(p.livroId) === 'Ficha');

    const createPrintPedidosTableHTML = (pedidos) => {
        if (!pedidos.length) return '<p>Nenhum pedido.</p>';

        return `
            <table class="styled-table">
                <thead>
                    <tr>
                        <th>Livro (Ano)</th>
                        <th>Fornecedor</th>
                        <th>Qtd</th>
                        <th>Estado</th>
                    </tr>
                </thead>
                <tbody>
                    ${pedidos.map((p) => {
                        const livro = findLivroById(p.livroId) || { nome: 'N/A', ano: '' };
                        const fornecedorNome = getFornecedorNomeByLivroId(p.livroId);
                        return `
                            <tr>
                                <td>${livro.nome} (${livro.ano})</td>
                                <td>${fornecedorNome}</td>
                                <td>${p.quantidade}</td>
                                <td>
                                    <span class="badge badge-${normalizeEstado(p.estado).replace(/\s/g, '-')}">
                                        ${p.estado}
                                    </span>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    };

    const createScreenPedidosTableHTML = (pedidos, tipo) => {
        const hasAtribuido = pedidos.some((p) => estadoEhAtribuido(p.estado));

        const headerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                <h4 style="margin: 0;">${tipo}</h4>
                ${hasAtribuido
                    ? `<button type="button" class="btn btn-success entregar-todos-btn" data-tipo="${tipo}">Entregar Todos</button>`
                    : ''}
            </div>
        `;

        if (!pedidos.length) {
            return `${headerHTML}<p>Nenhum pedido existente.</p>`;
        }

        return `
            ${headerHTML}
            <table class="styled-table">
                <thead>
                    <tr>
                        <th>Livro (Ano)</th>
                        <th>Fornecedor</th>
                        <th>Qtd</th>
                        <th>Estado</th>
                        <th class="no-print">Ações</th>
                    </tr>
                </thead>
                <tbody>
                    ${pedidos.map((p) => {
                        const livro = findLivroById(p.livroId) || { nome: 'N/A', ano: '' };
                        const fornecedorNome = getFornecedorNomeByLivroId(p.livroId);

                        return `
                            <tr>
                                <td>${livro.nome} (${livro.ano})</td>
                                <td>${fornecedorNome}</td>
                                <td>${p.quantidade}</td>
                                <td>
                                    <span class="badge badge-${normalizeEstado(p.estado).replace(/\s/g, '-')}">
                                        ${p.estado}
                                    </span>
                                </td>
                                <td class="action-buttons no-print">
                                    <button
                                        class="btn btn-success entregar-btn"
                                        data-id="${p.id}"
                                        ${!estadoEhAtribuido(p.estado) ? 'disabled' : ''}
                                    >
                                        Entregar
                                    </button>
                                    <button class="btn btn-danger delete-pedido-btn" data-id="${p.id}">
                                        Apagar
                                    </button>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    };

    const fichaHTMLForPrint = `
        <div class="print-header aluno-header">
            <h1>${aluno.nome}</h1>
        </div>

        <div class="aluno-details-print">
            <p><strong>Ano:</strong> ${aluno.ano}</p>
            <p><strong>NIF:</strong> ${aluno.nif || 'N/A'}</p>
            <p><strong>Contacto:</strong> ${aluno.contacto || 'N/A'}</p>
        </div>

        <div class="signature-box-print">
            <div class="signature-area">
                <p>Assinatura do Encarregado de Educação / Aluno:</p>
                <div class="signature-line"></div>
            </div>
            <div class="date-area">
                <p>Data: ${new Date().toLocaleDateString('pt-PT')}</p>
            </div>
        </div>

        <div class="highlight-warning-container">
            ${aluno.encadernarManuais ? '<span class="highlight-warning">Encadernar Manuais</span>' : ''}
            ${aluno.encadernarFichas ? '<span class="highlight-warning">Encadernar Fichas</span>' : ''}
        </div>

        <div class="print-section">
            <h4 class="print-section-title">Manuais</h4>
            ${createPrintPedidosTableHTML(pedidosManuais)}
        </div>

        <div class="print-section" style="margin-top: 1rem;">
            <h4 class="print-section-title">Fichas</h4>
            ${createPrintPedidosTableHTML(pedidosFichas)}
        </div>
    `;

    document.getElementById('printable-ficha-aluno').innerHTML = fichaHTMLForPrint;

    mainContainer.innerHTML = `
        <div class="module-card no-print">
            <div class="module-header">
                <button data-action="navigate" data-view="alunos" class="btn btn-secondary">&laquo; Voltar</button>
                <h2 style="flex-grow: 1; text-align: center;">Ficha do Aluno</h2>
                <button onclick="window.printFichaAluno()" class="btn btn-info">Imprimir</button>
            </div>
        </div>

        <form id="aluno-edit-form">
            <div class="module-card no-print">
                <div class="module-header">
                    <h3>Detalhes do Aluno</h3>
                </div>
                <div class="module-content">
                    <div class="form-grid" style="grid-template-columns: 2fr 1fr;">
                        <div class="form-group" style="grid-column: 1 / -1;">
                            <label>Nome:</label>
                            <input type="text" name="nome" value="${aluno.nome}" required>
                        </div>
                        <div class="form-group">
                            <label>NIF:</label>
                            <input type="text" name="nif" value="${aluno.nif || ''}">
                        </div>
                        <div class="form-group">
                            <label>Contacto:</label>
                            <input type="tel" name="contacto" value="${aluno.contacto || ''}">
                        </div>
                        <div class="form-group" style="grid-column: 1 / -1;">
                            <label>Ano:</label>
                            <select name="ano" required>${getAnoOptions(aluno.ano)}</select>
                        </div>
                    </div>
                </div>
            </div>

            <div class="module-card no-print">
                <div class="module-header">
                    <h3>Opções de Encadernação</h3>
                </div>
                <div class="module-content">
                    <div class="form-grid" style="grid-template-columns: 1fr 1fr;">
                        <div class="form-group checkbox-group">
                            <label for="encadernarManuais">Encadernar Manuais?</label>
                            <input type="checkbox" name="encadernarManuais" id="encadernarManuais" ${aluno.encadernarManuais ? 'checked' : ''}>
                        </div>
                        <div class="form-group checkbox-group">
                            <label for="encadernarFichas">Encadernar Fichas?</label>
                            <input type="checkbox" name="encadernarFichas" id="encadernarFichas" ${aluno.encadernarFichas ? 'checked' : ''}>
                        </div>
                    </div>
                </div>
            </div>
        </form>

        <div class="module-card no-print">
            <div class="form-actions" style="padding: 1.5rem; justify-content: space-between;">
                <button type="button" id="delete-aluno-btn" class="btn btn-danger">Apagar Aluno</button>
                <button type="submit" form="aluno-edit-form" class="btn btn-primary">Guardar Alterações</button>
            </div>
        </div>

        <div class="module-card no-print">
            <div class="module-header">
                <h3>Adicionar Pedidos</h3>
            </div>
            <div class="module-content" id="add-pedidos-container"></div>
        </div>

        <div class="module-card no-print">
            <div class="module-header">
                <h3>Pedidos Existentes</h3>
            </div>
            <div class="module-content" id="pedidos-existentes-container"></div>
        </div>
    `;

    document.getElementById('add-pedidos-container').innerHTML = `
        <form id="pedido-manual-form" class="form-grid no-print">
            <div class="form-group">
                <label>Manual (por Ano):</label>
                <select name="livroId" required>
                    <option value="">Selecione um manual...</option>
                    ${cache.livros
                        .filter((l) => String(l.ano) === String(aluno.ano) && (l.tipo || 'Manual') === 'Manual')
                        .map((l) => {
                            const fornecedor = findFornecedorById(l.fornecedorId);
                            return `<option value="${l.id}">${l.nome} — ${fornecedor?.nome || 'Sem fornecedor'}</option>`;
                        })
                        .join('')}
                </select>
            </div>
            <div class="form-group">
                <label>Adicionar por ISBN:</label>
                <input type="text" class="isbn-add-input" data-tipo="Manual" placeholder="Ler código de barras do manual..." maxlength="20">
            </div>
            <div class="form-group">
                <label>Quantidade:</label>
                <input type="number" name="quantidade" value="1" min="1" required>
            </div>
            <div class="form-actions">
                <button type="submit" class="btn btn-primary">Adicionar Manual</button>
            </div>
        </form>

        <hr style="margin: 2rem 0; border-top: 2px dashed #eee;">

        <form id="pedido-ficha-form" class="form-grid no-print">
            <div class="form-group">
                <label>Ficha (por Ano):</label>
                <select name="livroId" required>
                    <option value="">Selecione uma ficha...</option>
                    ${cache.livros
                        .filter((l) => String(l.ano) === String(aluno.ano) && l.tipo === 'Ficha')
                        .map((l) => {
                            const fornecedor = findFornecedorById(l.fornecedorId);
                            return `<option value="${l.id}">${l.nome} — ${fornecedor?.nome || 'Sem fornecedor'}</option>`;
                        })
                        .join('')}
                </select>
            </div>
            <div class="form-group">
                <label>Adicionar por ISBN:</label>
                <input type="text" class="isbn-add-input" data-tipo="Ficha" placeholder="Ler código de barras da ficha..." maxlength="20">
            </div>
            <div class="form-group">
                <label>Quantidade:</label>
                <input type="number" name="quantidade" value="1" min="1" required>
            </div>
            <div class="form-actions">
                <button type="submit" class="btn btn-primary">Adicionar Ficha</button>
            </div>
        </form>
    `;

    document.getElementById('pedidos-existentes-container').innerHTML = `
        ${createScreenPedidosTableHTML(pedidosManuais, 'Manuais')}
        <hr style="margin: 2rem 0; border-top: 2px dashed #eee;">
        ${createScreenPedidosTableHTML(pedidosFichas, 'Fichas')}
    `;

    const reloadFicha = async (preserveScroll = false) => {
        const scrollY = preserveScroll ? window.scrollY : 0;
        await loadCache();
        await renderFichaAluno(alunoId);
        if (preserveScroll) window.scrollTo(0, scrollY);
    };

    document.getElementById('aluno-edit-form').onsubmit = async (e) => {
        e.preventDefault();

        try {
            const data = Object.fromEntries(new FormData(e.target));
            data.encadernarManuais = e.target.encadernarManuais.checked;
            data.encadernarFichas = e.target.encadernarFichas.checked;

            await alunosDB.update(alunoId, data);

            await showAlert("Dados atualizados!", "Sucesso");
            await loadCache();
            await renderFichaAluno(alunoId);

        } catch (err) {
            console.error(err);
            await showAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    document.getElementById('delete-aluno-btn').onclick = async () => {
        const ok = await showConfirm(
            "Tem a certeza que quer apagar este aluno e todos os seus pedidos?",
            "Apagar Aluno"
        );
        if (!ok) return;

        try {
            await Promise.all(getPedidosByAlunoId(alunoId).map((p) => pedidosDB.delete(p.id)));
            await alunosDB.delete(alunoId);
            await loadCache();
            await navigate('alunos');
        } catch (err) {
            console.error(err);
            await showAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    const handlePedidoSubmit = async (e) => {
        e.preventDefault();

        try {
            const form = e.target;
            const data = Object.fromEntries(new FormData(form));

            if (!data.livroId) {
                await showAlert("Por favor, selecione um item.", "Aviso");
                return;
            }

            if (cache.pedidos.some((p) =>
                sameId(p.alunoId, alunoId) &&
                sameId(p.livroId, data.livroId)
            )) {
                await showAlert("Este livro já foi adicionado para este aluno.", "Aviso");
                return;
            }

            await pedidosDB.insert({
                ...data,
                alunoId,
                estado: "Pendente",
                quantidadeRecebida: 0,
                timestamp: new Date().toISOString()
            });

            await reloadFicha(true);

        } catch (error) {
            console.error("Erro ao adicionar pedido:", error);
            await showAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    const handleIsbnSubmit = async (e) => {
        const isbn = e.target.value.trim();
        if (!isbn) return;

        try {
            const livro = cache.livros.find((l) => l.isbn === isbn);
            e.target.value = '';

            if (!livro) {
                await showAlert("ISBN não encontrado na base de dados.", "Aviso");
                return;
            }

            if (String(livro.ano) !== String(aluno.ano)) {
                await showAlert(
                    `Este livro é do ${livro.ano}º ano, mas o aluno está no ${aluno.ano}º ano.`,
                    "Aviso"
                );
                return;
            }

            if (cache.pedidos.some((p) =>
                sameId(p.alunoId, alunoId) &&
                sameId(p.livroId, livro.id)
            )) {
                await showAlert("Este livro já foi adicionado para este aluno.", "Aviso");
                return;
            }

            await pedidosDB.insert({
                alunoId,
                livroId: livro.id,
                quantidade: 1,
                estado: "Pendente",
                quantidadeRecebida: 0,
                timestamp: new Date().toISOString()
            });

            await reloadFicha(true);

        } catch (error) {
            console.error("Erro ao adicionar pedido por ISBN:", error);
            await showAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    document.getElementById('pedido-manual-form').onsubmit = handlePedidoSubmit;
    document.getElementById('pedido-ficha-form').onsubmit = handlePedidoSubmit;

    document.querySelectorAll('.isbn-add-input').forEach((input) => {
        input.onchange = handleIsbnSubmit;
    });

document.getElementById('pedidos-existentes-container').onclick = async (e) => {
    const button = e.target.closest('button');
    if (!button) return;

    try {
if (button.classList.contains('entregar-btn')) {
    const pedidoId = Number(button.dataset.id);
    const pedido = cache.pedidos.find((p) => sameId(p.id, pedidoId));

    if (!pedido) {
        await showAlert("Pedido não encontrado.", "Aviso");
        return;
    }

    const estadoAtual = normalizeEstado(pedido.estado);
    const qtdPedido = Number(pedido.quantidade) || 0;

    // 1) Se já está atribuído -> entrega
    if (estadoAtual === 'atribuido') {
        await pedidosDB.update(pedidoId, { estado: 'Entregue' });
        await reloadFicha(true);
        return;
    }

    // 2) Se não está em encomenda, bloqueia
    if (estadoAtual !== 'em encomenda') {
        await showAlert("Só é possível entregar pedidos 'Atribuido' ou 'Em Encomenda'.", "Aviso");
        return;
    }

    const livro = findLivroById(pedido.livroId);
    if (!livro) {
        await showAlert("Livro do pedido não encontrado.", "Erro");
        return;
    }

    // RECEBIDO: soma por livroId em TODAS encomendas (evita problema de fornecedorId/string)
    const totalRecebido = cache.encomendas.reduce((sumEnc, enc) => {
        const somaItens = (enc.items || [])
            .filter((it) => sameId(it.livroId, pedido.livroId))
            .reduce((s, it) => s + (Number(it.qtdRecebida) || 0), 0);
        return sumEnc + somaItens;
    }, 0);

    // RESERVADO/SAÍDO
    const totalEntregue = cache.pedidos
        .filter((p) => sameId(p.livroId, pedido.livroId) && normalizeEstado(p.estado) === 'entregue')
        .reduce((s, p) => s + (Number(p.quantidade) || 0), 0);

    const totalAtribuido = cache.pedidos
        .filter((p) => sameId(p.livroId, pedido.livroId) && normalizeEstado(p.estado) === 'atribuido')
        .reduce((s, p) => s + (Number(p.quantidade) || 0), 0);

    const stockLivre = totalRecebido - totalEntregue - totalAtribuido;

    console.log('[ENTREGAR DEBUG]', {
        pedidoId,
        livroId: pedido.livroId,
        estadoAtual,
        qtdPedido,
        totalRecebido,
        totalEntregue,
        totalAtribuido,
        stockLivre
    });

    if (stockLivre < qtdPedido) {
        await showAlert(`Sem stock disponível para atribuir. Stock livre: ${stockLivre}`, "Aviso");
        return;
    }

    // 3) Tem stock -> passa para Atribuido (como pediste) e recarrega
    await pedidosDB.update(pedidoId, { estado: 'Atribuido' });
    await reloadFicha(true);
    return;
}

        if (button.classList.contains('delete-pedido-btn')) {
            const ok = await showConfirm("Apagar pedido?", "Confirmação");
            if (!ok) return;

            await pedidosDB.delete(Number(button.dataset.id));
            await reloadFicha(true);
            return;
        }

        if (button.classList.contains('entregar-todos-btn')) {
            const tipo = button.dataset.tipo;
            const tipoLivro = tipo === 'Manuais' ? 'Manual' : 'Ficha';

            const pedidosParaEntregar = getPedidosByAlunoId(alunoId).filter((p) =>
                estadoEhAtribuido(p.estado) &&
                getLivroTipo(p.livroId) === tipoLivro
            );

            const ok = await showConfirm(
                `Entregar todos os ${tipo.toLowerCase()} com estado 'Atribuido'?`,
                "Entregar Todos"
            );

            if (ok && pedidosParaEntregar.length > 0) {
                await Promise.all(
                    pedidosParaEntregar.map((p) => pedidosDB.update(p.id, { estado: 'Entregue' }))
                );
                await reloadFicha(true);
            }
            return;
        }
    } catch (error) {
        console.error("Erro na ação do pedido:", error);
        await showAlert(GENERIC_ERROR_MSG, "Erro");
    }
};
}

window.printFichaAluno = () => {
    const printableContent = document.getElementById('printable-ficha-aluno');

    if (!printableContent || !printableContent.innerHTML) return;

    const dualContainer = document.createElement('div');
    dualContainer.className = 'print-dual-container';
    dualContainer.innerHTML = `
        <div class="print-dual-copy">${printableContent.innerHTML}</div>
        <div class="print-dual-copy">${printableContent.innerHTML}</div>
    `;

    document.body.appendChild(dualContainer);
    document.body.classList.add('printing-ficha-aluno');

    window.print();

    document.body.removeChild(dualContainer);
    document.body.classList.remove('printing-ficha-aluno');
};