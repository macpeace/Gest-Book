const ESTADOS_PEDIDO = {
    PENDENTE: 'Pendente',
    EM_ENCOMENDA: 'Em Encomenda',
    ATRIBUIDO: 'Atribuido',
    ENTREGUE: 'Entregue'
};

const ESTADOS_ENCOMENDA = {
    PENDENTE: 'Pendente',
    PARCIAL: 'Parcial',
    COMPLETA: 'Completa'
};

function normalizeEstado(estado = '') {
    return String(estado)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
}

function estadoEq(valor, esperado) {
    return normalizeEstado(valor) === normalizeEstado(esperado);
}

function toInt(value, fallback = 0) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) ? n : fallback;
}

async function renderEncomendasList() {
    const state = viewStates.encomendas;
    state.filters = state.filters || {};
    state.currentPage = state.currentPage || 1;

    mainContainer.innerHTML = `
        <div class="module-card">
            <div class="module-header">
                <h2>Gerar Encomenda</h2>
            </div>
            <div class="module-content">
                <form id="encomenda-form" class="form-grid">
                    <div class="form-group">
                        <label>Fornecedor:</label>
                        <select name="fornecedorId" required>
                            <option value="">Selecione um fornecedor...</option>
                            ${[...cache.fornecedores]
                                .sort((a, b) => a.nome.localeCompare(b.nome))
                                .map((f) => `<option value="${f.id}">${f.nome}</option>`)
                                .join('')}
                        </select>
                    </div>
                    <div class="form-actions">
                        <button type="button" id="gerar-lista-btn" class="btn btn-info">Gerar Ficheiro</button>
                        <button type="button" id="consultar-encomenda-btn" class="btn btn-primary">Consultar Pendentes</button>
                        <button type="button" id="listar-stock-btn" class="btn btn-secondary">Listar Stock</button>
                        <button type="submit" class="btn btn-success">Confirmar Encomenda</button>
                    </div>
                </form>
            </div>
        </div>

        <div class="module-card">
            <div class="module-header">
                <h3>Encomendas Existentes</h3>
            </div>
            <div class="module-content" style="padding-bottom: 0;">
                <form id="encomenda-filter-form" class="form-grid" style="grid-template-columns: 1fr 1fr 1fr auto; padding-bottom: 1rem;">
                    <div class="form-group">
                        <label>Fornecedor:</label>
                        <select name="fornecedorId">
                            <option value="">Todos</option>
                            ${[...cache.fornecedores]
                                .sort((a, b) => a.nome.localeCompare(b.nome))
                                .map((f) => `
                                    <option value="${f.id}" ${sameId(state.filters.fornecedorId, f.id) ? 'selected' : ''}>
                                        ${f.nome}
                                    </option>
                                `)
                                .join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Nº Encomenda:</label>
                        <input type="text" name="numEncomendaForn" value="${state.filters.numEncomendaForn || ''}">
                    </div>
                    <div class="form-group">
                        <label>Estado:</label>
                        <select name="estado">
                            <option value="">Ativas</option>
                            <option value="Todos">Todas</option>
                            <option>${ESTADOS_ENCOMENDA.PENDENTE}</option>
                            <option>${ESTADOS_ENCOMENDA.PARCIAL}</option>
                            <option>${ESTADOS_ENCOMENDA.COMPLETA}</option>
                        </select>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn">Filtrar</button>
                        <button type="button" id="clear-encomenda-filters" class="btn btn-secondary">Limpar</button>
                    </div>
                </form>
            </div>
            <div class="module-content">
                <table class="styled-table">
                    <thead>
                        <tr>
                            <th>Fornecedor</th>
                            <th>Data</th>
                            <th>Nº Encomenda</th>
                            <th>Estado</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody id="encomendas-table-body"></tbody>
                </table>
                <div id="pagination-controls" class="pagination-controls no-print"></div>
            </div>
        </div>
    `;

    const renderTable = () => {
        const hasFilters = state.filters.fornecedorId || state.filters.numEncomendaForn || state.filters.estado;

        let encomendasToShow = [...cache.encomendas].sort((a, b) => new Date(b.data) - new Date(a.data));

        if (hasFilters) {
            encomendasToShow = encomendasToShow.filter((enc) =>
                (!state.filters.fornecedorId || sameId(enc.fornecedorId, state.filters.fornecedorId)) &&
                (!state.filters.numEncomendaForn || (enc.numEncomendaForn && enc.numEncomendaForn.toLowerCase().includes(state.filters.numEncomendaForn.toLowerCase()))) &&
                (state.filters.estado === 'Todos' || !state.filters.estado || enc.estado === state.filters.estado)
            );
        } else {
            encomendasToShow = encomendasToShow
                .filter((enc) => !estadoEq(enc.estado, ESTADOS_ENCOMENDA.COMPLETA))
                .slice(0, 10);
        }

        const totalItems = encomendasToShow.length;
        const paginatedEncomendas = encomendasToShow.slice(
            (state.currentPage - 1) * ITEMS_PER_PAGE,
            state.currentPage * ITEMS_PER_PAGE
        );

        document.getElementById('encomendas-table-body').innerHTML = paginatedEncomendas.map((enc) => `
            <tr>
                <td>${(findFornecedorById(enc.fornecedorId) || { nome: 'N/A' }).nome}</td>
                <td>${new Date(enc.data).toLocaleDateString('pt-PT')}</td>
                <td>${enc.numEncomendaForn || ''}</td>
                <td><span class="status-pill ${normalizeEstado(enc.estado)}">${enc.estado}</span></td>
                <td class="action-buttons">
                    <button
                        class="btn btn-info"
                        data-action="navigate"
                        data-view="ficha_encomenda"
                        data-payload="${enc.id}"
                    >
                        VER
                    </button>
                </td>
            </tr>
        `).join('');

        renderPagination('pagination-controls', state, totalItems, renderTable);
    };

    if (state.filters.estado) {
        document.querySelector('#encomenda-filter-form select[name="estado"]').value = state.filters.estado;
    }

    if (state.filters.fornecedorId) {
        document.querySelector('#encomenda-filter-form select[name="fornecedorId"]').value = state.filters.fornecedorId;
    }

    document.getElementById('consultar-encomenda-btn').onclick = () => {
        const id = document.querySelector('#encomenda-form [name="fornecedorId"]').value;
        if (id) navigate('consulta_encomenda', id);
    };

    document.getElementById('listar-stock-btn').onclick = async () => {
        const fornecedorId = document.querySelector('#encomenda-form [name="fornecedorId"]').value;
        if (!fornecedorId) {
            await showAlert("Selecione um fornecedor.", "Aviso");
            return;
        }
        await navigate('stock_fornecedor', fornecedorId);
    };

    document.getElementById('encomenda-filter-form').onsubmit = (e) => {
        e.preventDefault();
        state.filters = Object.fromEntries(new FormData(e.target));
        state.currentPage = 1;
        renderTable();
    };

    document.getElementById('clear-encomenda-filters').onclick = () => {
        state.filters = {};
        state.currentPage = 1;
        document.getElementById('encomenda-filter-form').reset();
        renderTable();
    };

    const getItemsForFornecedor = (fornecedorId) => {
        const items = {};

        cache.pedidos
            .filter((p) => estadoEq(p.estado, ESTADOS_PEDIDO.PENDENTE))
            .forEach((p) => {
                const livro = findLivroById(p.livroId);
                if (livro && sameId(livro.fornecedorId, fornecedorId)) {
                    items[p.livroId] = (items[p.livroId] || 0) + toInt(p.quantidade, 0);
                }
            });

        return Object.keys(items).map((livroId) => ({
            livroId,
            qtdPedida: items[livroId],
            qtdRecebida: 0
        }));
    };

    document.getElementById('gerar-lista-btn').onclick = async () => {
        const fornecedorId = document.querySelector('#encomenda-form [name="fornecedorId"]').value;
        const fornecedor = findFornecedorById(fornecedorId);

        if (!fornecedor) {
            await showAlert("Selecione um fornecedor.", "Aviso");
            return;
        }

        const items = getItemsForFornecedor(fornecedorId);
        if (items.length === 0) {
            await showAlert("Não há pedidos pendentes para este fornecedor.", "Aviso");
            return;
        }

        const formatForExcel = (value) => `="${value || ''}"`;
        let csvData;
        let config = { delimiter: ';', header: false };
        let fileName;
        const today = new Date().toISOString().slice(0, 10);
        const fornecedorNome = fornecedor.nome.toLowerCase();

        if (fornecedorNome.includes("porto editora")) {
            csvData = items.map((item) => {
                const livro = findLivroById(item.livroId);
                return [item.qtdPedida, formatForExcel(livro?.cdpe)];
            });
            fileName = `Encomenda_Porto-Editora_${today}.csv`;

        } else if (fornecedorNome.includes("leya")) {
            csvData = items.map((item) => {
                const livro = findLivroById(item.livroId);
                return [formatForExcel(livro?.isbn), item.qtdPedida];
            });
            fileName = `Encomenda_LEYA_${today}.csv`;

        } else {
            config = { delimiter: ';', header: true };
            csvData = items.map((item) => {
                const livro = findLivroById(item.livroId);
                return {
                    ISBN: formatForExcel(livro?.isbn),
                    Nome: livro?.nome || "",
                    Quantidade: item.qtdPedida
                };
            });
            fileName = `Encomenda_${fornecedor.nome.replace(/\s/g, "-")}_${today}.csv`;
        }

        const csv = Papa.unparse(csvData, config);
        const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");

        link.href = URL.createObjectURL(blob);
        link.setAttribute("download", fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    document.getElementById('encomenda-form').onsubmit = async (e) => {
        e.preventDefault();

        try {
            const ok = await showConfirm(
                "Gerar uma encomenda para os livros pendentes deste fornecedor?",
                "Gerar Encomenda"
            );
            if (!ok) return;

            const fornecedorId = new FormData(e.target).get("fornecedorId");
            if (!fornecedorId) {
                await showAlert("Por favor, selecione um fornecedor.", "Aviso");
                return;
            }

            const items = getItemsForFornecedor(fornecedorId);
            if (items.length === 0) {
                await showAlert("Não há pedidos pendentes para este fornecedor.", "Aviso");
                return;
            }

            const pedidosAfetados = cache.pedidos
                .filter((p) =>
                    estadoEq(p.estado, ESTADOS_PEDIDO.PENDENTE) &&
                    items.some((i) => sameId(i.livroId, p.livroId))
                )
                .map((p) => p.id);

            const insertedEncomenda = await encomendasDB.insert({
                fornecedorId,
                data: new Date().toISOString().slice(0, 10),
                estado: ESTADOS_ENCOMENDA.PENDENTE,
                items,
                numEncomendaForn: ""
            });

            await Promise.all(
                pedidosAfetados.map((id) => pedidosDB.update(id, { estado: ESTADOS_PEDIDO.EM_ENCOMENDA }))
            );

            await showAlert("Encomenda gerada com sucesso!", "Sucesso");
            await loadCache();
            await navigate("ficha_encomenda", insertedEncomenda.id);

        } catch (error) {
            console.error("Erro ao gerar encomenda:", error);
            await showAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    renderTable();
}

async function renderStockFornecedor(fornecedorId) {
    console.log('[STOCK] payload fornecedorId =', fornecedorId, 'tipo=', typeof fornecedorId);

    const fornecedor = findFornecedorById(fornecedorId);
    console.log('[STOCK] fornecedor encontrado =', fornecedor);

    if (!fornecedor) {
        console.warn('[STOCK] fornecedor não encontrado -> voltar encomendas');
        await navigate('encomendas');
        return;
    }

    const toNum = (v) => {
        const n = Number(v);
        return Number.isFinite(n) ? n : 0;
    };

    const encomendasDoFornecedor = cache.encomendas.filter((e) => sameId(e.fornecedorId, fornecedorId));
    console.log('[STOCK] encomendas do fornecedor:', encomendasDoFornecedor);

    const recebidosPorLivro = {};
    encomendasDoFornecedor.forEach((e) => {
        (e.items || []).forEach((item) => {
            const livro = findLivroById(item.livroId);

            console.log('[STOCK][ITEM]', {
                encomendaId: e.id,
                itemLivroId: item.livroId,
                qtdPedida: item.qtdPedida,
                qtdRecebidaRaw: item.qtdRecebida,
                qtdRecebidaNum: toNum(item.qtdRecebida),
                livroExiste: !!livro,
                livroFornecedorId: livro?.fornecedorId,
                mesmoFornecedor: livro ? sameId(livro.fornecedorId, fornecedorId) : false
            });

            if (!livro || !sameId(livro.fornecedorId, fornecedorId)) return;

            recebidosPorLivro[item.livroId] = (recebidosPorLivro[item.livroId] || 0) + toNum(item.qtdRecebida);
        });
    });

    console.log('[STOCK] recebidosPorLivro =', recebidosPorLivro);

    const entreguesPorLivro = {};
    cache.pedidos
        .filter((p) => normalizeEstado(p.estado) === 'entregue')
        .forEach((p) => {
            const livro = findLivroById(p.livroId);
            if (!livro || !sameId(livro.fornecedorId, fornecedorId)) return;

            entreguesPorLivro[p.livroId] = (entreguesPorLivro[p.livroId] || 0) + toNum(p.quantidade);
        });

    console.log('[STOCK] entreguesPorLivro =', entreguesPorLivro);

    const livroIds = new Set([
        ...Object.keys(recebidosPorLivro),
        ...Object.keys(entreguesPorLivro)
    ]);

    console.log('[STOCK] livroIds considerados =', [...livroIds]);

    const rows = [...livroIds]
        .map((livroId) => {
            const livro = findLivroById(livroId);
            if (!livro) return null;

            const recebida = recebidosPorLivro[livroId] || 0;
            const entregue = entreguesPorLivro[livroId] || 0;
            const stock = recebida - entregue;

            return { livro, recebida, entregue, stock };
        })
        .filter(Boolean)
        .sort((a, b) => (a.livro.nome || '').localeCompare(b.livro.nome || ''));

    console.table(rows.map(r => ({
        livro: r.livro.nome,
        recebida: r.recebida,
        entregue: r.entregue,
        stock: r.stock
    })));

    const totalRecebido = rows.reduce((s, r) => s + r.recebida, 0);
    const totalEntregue = rows.reduce((s, r) => s + r.entregue, 0);
    const totalStock = rows.reduce((s, r) => s + r.stock, 0);

    console.log('[STOCK] totais =>', { totalRecebido, totalEntregue, totalStock });

    mainContainer.innerHTML = `
        <div class="module-card">
            <div class="module-header">
                <button data-action="navigate" data-view="encomendas" class="btn btn-secondary">&laquo; Voltar</button>
                <h2 style="flex-grow: 1; text-align: center;">Stock - ${fornecedor.nome}</h2>
            </div>
            <div class="module-content">
                <div style="display:flex; gap:1rem; margin-bottom:1rem; flex-wrap:wrap;">
                    <span><strong>Recebido:</strong> ${totalRecebido}</span>
                    <span><strong>Entregue:</strong> ${totalEntregue}</span>
                    <span><strong>Stock Atual:</strong> ${totalStock}</span>
                </div>
                ${rows.length === 0 ? '<p>Sem movimentos de stock para este fornecedor.</p>' : `
                    <table class="styled-table">
                        <thead>
                            <tr>
                                <th>Livro</th>
                                <th>Ano</th>
                                <th>ISBN</th>
                                <th>Recebido</th>
                                <th>Entregue</th>
                                <th>Stock</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows.map((r) => `
                                <tr>
                                    <td>${r.livro.nome}</td>
                                    <td>${r.livro.ano}</td>
                                    <td>${r.livro.isbn || ''}</td>
                                    <td>${r.recebida}</td>
                                    <td>${r.entregue}</td>
                                    <td><strong>${r.stock}</strong></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                `}
            </div>
        </div>
    `;
}

async function renderConsultaEncomenda(fornecedorId) {
    const fornecedor = findFornecedorById(fornecedorId);

    if (!fornecedor) {
        await navigate('encomendas');
        return;
    }

    const itemsAgrupados = Object.entries(
        cache.pedidos
            .filter((p) =>
                estadoEq(p.estado, ESTADOS_PEDIDO.PENDENTE) &&
                sameId(findLivroById(p.livroId)?.fornecedorId, fornecedorId)
            )
            .reduce((acc, p) => {
                acc[p.livroId] = (acc[p.livroId] || 0) + toInt(p.quantidade, 0);
                return acc;
            }, {})
    ).map(([livroId, quantidade]) => ({
        ...findLivroById(livroId),
        quantidade
    }));

    mainContainer.innerHTML = `
        <div class="module-card">
            <div class="module-header">
                <button data-action="navigate" data-view="encomendas" class="btn btn-secondary">&laquo; Voltar</button>
                <h2 style="flex-grow: 1; text-align: center;">Consulta para ${fornecedor.nome}</h2>
            </div>
            <div class="module-content">
                <div style="text-align: center; margin-bottom: 1.5rem; font-size: 1.2rem;">
                    <strong>Total de Livros a Encomendar: ${itemsAgrupados.reduce((s, i) => s + i.quantidade, 0)}</strong>
                </div>

                ${itemsAgrupados.length === 0
                    ? '<p>Não há livros pendentes para este fornecedor.</p>'
                    : `
                        <table class="styled-table">
                            <thead>
                                <tr>
                                    <th>Livro</th>
                                    <th>Ano</th>
                                    <th>ISBN</th>
                                    <th>Qtd. a Encomendar</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${itemsAgrupados
                                    .sort((a, b) => a.nome.localeCompare(b.nome))
                                    .map((item) => `
                                        <tr>
                                            <td>${item.nome}</td>
                                            <td>${item.ano}</td>
                                            <td>${item.isbn || ''}</td>
                                            <td>${item.quantidade}</td>
                                        </tr>
                                    `).join('')}
                            </tbody>
                        </table>
                    `
                }
            </div>
        </div>
    `;
}

async function renderFichaEncomenda(encomendaId) {
    const encomenda = findEncomendaById(encomendaId);

    if (!encomenda) {
        await navigate('encomendas');
        return;
    }

    if (!Array.isArray(encomenda.items)) encomenda.items = [];
    encomenda.items = encomenda.items.map((it) => ({
        ...it,
        qtdPedida: Number(it.qtdPedida) || 0,
        qtdRecebida: Number(it.qtdRecebida) || 0
    }));

    const createEncomendaTableHTML = (items, tipo) => {
        const filteredItems = items.filter((item) => (findLivroById(item.livroId)?.tipo || 'Manual') === tipo);

        if (filteredItems.length === 0) {
            return '<div style="text-align: center; padding: 1rem;"><p>Nenhum item.</p></div>';
        }

        return `
            <table class="styled-table">
                <thead>
                    <tr>
                        <th>Livro</th>
                        <th>Ano</th>
                        <th>ISBN</th>
                        <th>Qtd Pedida</th>
                        <th class="no-print">Qtd Recebida</th>
                    </tr>
                </thead>
                <tbody>
                    ${filteredItems.map((item) => {
                        const livro = findLivroById(item.livroId) || { nome: '', ano: '', isbn: '' };
                        const qtdRecebida = Number(item.qtdRecebida) || 0;
                        const qtdPedida = Number(item.qtdPedida) || 0;
                        const disabledAttr = qtdRecebida >= qtdPedida ? 'disabled' : '';

                        return `
                            <tr>
                                <td>${livro.nome}</td>
                                <td>${livro.ano}</td>
                                <td>
                                    <span class="isbn-text">${livro.isbn || ''}</span>
                                    <div class="print-only">
                                        <svg class="barcode-ean13 print-only" data-isbn="${livro.isbn || ''}"></svg>
                                    </div>
                                </td>
                                <td>${qtdPedida}</td>
                                <td class="no-print">
                                    <input type="number" name="${item.livroId}" value="${qtdRecebida}" min="0" max="${qtdPedida}" ${disabledAttr}>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    };

    mainContainer.innerHTML = `
        <div class="print-header encomenda-header print-only">
            <h1>Encomenda</h1>
            <h2>${(findFornecedorById(encomenda.fornecedorId) || { nome: 'N/A' }).nome}</h2>
            <h3>${new Date(encomenda.data).toLocaleDateString('pt-PT')}</h3>
        </div>

        <div class="module-card no-print">
            <div class="module-header">
                <button data-action="navigate" data-view="encomendas" class="btn btn-secondary">&laquo; Voltar</button>
                <h2 style="flex-grow: 1; text-align: center;">Ficha de Encomenda</h2>
                <button
                    onclick="document.body.classList.add('printing-ficha-encomenda'); window.print(); document.body.classList.remove('printing-ficha-encomenda');"
                    class="btn btn-info"
                >
                    Imprimir
                </button>
            </div>
        </div>

        <div class="module-card">
            <div class="module-content">
                <div class="no-print">
                    <div class="form-grid" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); align-items: center; gap: 1rem 2rem;">
                        <p><strong>Fornecedor:</strong> ${(findFornecedorById(encomenda.fornecedorId) || { nome: 'N/A' }).nome}</p>
                        <p><strong>Data:</strong> ${new Date(encomenda.data).toLocaleDateString('pt-PT')}</p>
                        <p><strong>Estado:</strong> ${encomenda.estado}</p>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label for="num-encomenda-forn-input" style="margin-bottom: 0.2rem;">Nº Enc. Forn.:</label>
                            <div style="display: flex; gap: 10px;">
                                <input type="text" id="num-encomenda-forn-input" value="${encomenda.numEncomendaForn || ''}" style="padding: 0.6rem;">
                                <button type="button" id="save-num-encomenda-forn-btn" class="btn btn-primary" style="padding: 0.6rem 1.2rem;">Salvar</button>
                            </div>
                        </div>
                    </div>

                    <div class="module-card" style="margin-top: 1.5rem;">
                        <div class="module-header" style="background-color: #f0f7ff;">
                            <h3>Recepção com Leitor</h3>
                        </div>
                        <div class="module-content">
                            <form id="barcode-scan-form" onsubmit="return false;">
                                <div class="form-group">
                                    <label for="barcode-scanner-input">Passe o leitor de ISBN aqui:</label>
                                    <input
                                        type="text"
                                        id="barcode-scanner-input"
                                        placeholder="Aguardando leitura..."
                                        autocomplete="off"
                                        maxlength="20"
                                    >
                                </div>
                            </form>
                        </div>
                    </div>
                </div>

                <form id="encomenda-details-form">
                    <div class="print-section">
                        <h4 class="print-section-title">Manuais</h4>
                        ${createEncomendaTableHTML(encomenda.items, 'Manual')}
                    </div>

                    <div class="print-section" style="margin-top: 2rem;">
                        <h4 class="print-section-title">Fichas</h4>
                        ${createEncomendaTableHTML(encomenda.items, 'Ficha')}
                    </div>

                    <div class="form-actions no-print">
                        <button type="submit" class="btn btn-primary">Confirmar Recepção e Atribuir Livros</button>
                    </div>
                </form>
            </div>
        </div>
    `;

    document.querySelectorAll('svg.barcode-ean13').forEach((svg) => {
        const isbn = svg.dataset.isbn;

        if (isbn && (isbn.length === 12 || isbn.length === 13)) {
            try {
                JsBarcode(svg, isbn, {
                    format: 'EAN13',
                    renderer: 'svg',
                    width: 2,
                    height: 70,
                    displayValue: true,
                    textAlign: 'center',
                    fontSize: 12,
                    textMargin: 0
                });
            } catch (e) {
                console.error(`Could not generate barcode for ISBN: ${isbn}`, e);
                svg.outerHTML = '<span>Barcode Error</span>';
            }
        } else if (isbn) {
            svg.outerHTML = '<span>ISBN Inválido</span>';
        }
    });

    const reloadEncomenda = async (preserveScroll = false) => {
        const scrollY = preserveScroll ? window.scrollY : 0;
        await loadCache();
        await renderFichaEncomenda(encomendaId);

        if (preserveScroll) {
            window.scrollTo(0, scrollY);
        }
    };

    document.getElementById('save-num-encomenda-forn-btn').onclick = async () => {
        const num = document.getElementById('num-encomenda-forn-input').value.trim();

        try {
            await encomendasDB.update(encomendaId, { numEncomendaForn: num });
            await showAlert("Número da encomenda salvo com sucesso!", "Sucesso");
            await reloadEncomenda();
        } catch (error) {
            console.error("Erro ao salvar número da encomenda:", error);
            await showAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    const detailsForm = document.getElementById('encomenda-details-form');

    detailsForm.onsubmit = async (e) => {
        e.preventDefault();

        const ok = await showConfirm(
            "Tem a certeza que quer confirmar estas quantidades? Esta ação irá atribuir os livros aos alunos e não pode ser revertida.",
            "Confirmar Quantidades"
        );
        if (!ok) return;

        try {
            const parseQty = (v) => {
                const n = Number(String(v).replace(',', '.'));
                return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
            };

            let totalPedida = 0;
            const updatedItems = [...encomenda.items.map((i) => ({ ...i }))];
            const newQuantities = {};

            for (const item of updatedItems) {
                const inputByName = e.target.elements.namedItem(String(item.livroId));
                const input = inputByName || e.target.querySelector(`input[name="${item.livroId}"]`);

                const qtdPedida = parseQty(item.qtdPedida);
                const qtdInput = parseQty(input ? input.value : item.qtdRecebida);

                newQuantities[item.livroId] = Math.min(qtdInput, qtdPedida);
                totalPedida += qtdPedida;
            }

            const totalRecebida = Object.values(newQuantities).reduce((s, q) => s + q, 0);

            for (const item of updatedItems) {
                const qtdRecebidaAntiga = parseQty(item.qtdRecebida);
                const qtdRecebidaNova = parseQty(newQuantities[item.livroId]);
                const qtdPorAtribuir = qtdRecebidaNova - qtdRecebidaAntiga;

                if (qtdPorAtribuir > 0) {
                    let qtdDisponivel = qtdPorAtribuir;

                    const pedidosParaEsteLivro = cache.pedidos
                        .filter((p) => {
                            const estado = String(p.estado || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
                            return sameId(p.livroId, item.livroId) && estado === 'em encomenda';
                        })
                        .sort((a, b) => new Date(a.timestamp || 0) - new Date(b.timestamp || 0));

                    for (const pedido of pedidosParaEsteLivro) {
                        if (qtdDisponivel <= 0) break;

                        const qtdPedido = parseQty(pedido.quantidade);
                        const qtdRecebidaNoPedido = parseQty(pedido.quantidadeRecebida);
                        const qtdNecessaria = Math.max(0, qtdPedido - qtdRecebidaNoPedido);

                        if (qtdNecessaria <= 0) continue;

                        const aAtribuir = Math.min(qtdDisponivel, qtdNecessaria);
                        const novaQtdRecebidaPedido = qtdRecebidaNoPedido + aAtribuir;

                        const novoEstadoPedido = novaQtdRecebidaPedido >= qtdPedido ? 'Atribuido' : pedido.estado;

                        await pedidosDB.update(pedido.id, {
                            estado: novoEstadoPedido,
                            quantidadeRecebida: novaQtdRecebidaPedido
                        });

                        qtdDisponivel -= aAtribuir;
                    }
                }

                item.qtdRecebida = qtdRecebidaNova;
            }

            const novoEstado =
                totalRecebida >= totalPedida
                    ? 'Completa'
                    : totalRecebida > 0
                        ? 'Parcial'
                        : 'Pendente';

            await encomendasDB.update(encomendaId, {
                items: updatedItems,
                estado: novoEstado
            });

            await showAlert("Recepção de encomenda guardada e livros atribuídos!", "Sucesso");
            await loadCache();
            await navigate('encomendas');
        } catch (error) {
            console.error("Erro ao confirmar recepção:", error);
            await showAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    const barcodeInput = document.getElementById('barcode-scanner-input');

    if (barcodeInput) {
        barcodeInput.focus();

        barcodeInput.onchange = async (e) => {
            const scannedBarcode = e.target.value.trim();
            e.target.value = '';

            if (!scannedBarcode) return;

            const livro = cache.livros.find((l) => l.isbn === scannedBarcode);
            if (!livro) {
                await showAlert('ISBN não encontrado na base de dados.', 'Aviso');
                e.target.focus();
                return;
            }

            const itemEncomenda = encomenda.items.find((item) => sameId(item.livroId, livro.id));
            if (!itemEncomenda) {
                await showAlert('Este livro não pertence a esta encomenda.', 'Aviso');
                e.target.focus();
                return;
            }

            const qtdInput = detailsForm.elements.namedItem(String(itemEncomenda.livroId)) ||
                             detailsForm.querySelector(`input[name="${itemEncomenda.livroId}"]`);

            if (qtdInput && !qtdInput.disabled) {
                const atual = Number(qtdInput.value) || 0;
                const max = Number(qtdInput.max) || Number.MAX_SAFE_INTEGER;
                qtdInput.value = Math.min(atual + 1, max);

                const row = qtdInput.closest('tr');
                if (row) {
                    row.style.backgroundColor = '#d4edda';
                    setTimeout(() => {
                        row.style.backgroundColor = '';
                    }, 600);
                }
            } else {
                await showAlert("Quantidade máxima já atingida ou campo desativado.", "Aviso");
            }

            e.target.focus();
        };
    }
}