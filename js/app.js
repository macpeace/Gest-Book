const views = {
    alunos: {
        name: 'Alunos',
        render: renderAlunosList,
        type: 'module'
    },
    fornecedores: {
        name: 'Fornecedores',
        render: renderFornecedores,
        type: 'module'
    },
    livros: {
        name: 'Livros',
        render: renderLivros,
        type: 'module'
    },
    estado_pedidos: {
        name: 'Estado Pedidos',
        render: renderEstadoPedidos,
        type: 'module'
    },
    encomendas: {
        name: 'Encomendas',
        render: renderEncomendasList,
        type: 'module'
    },

    // Views internas (não aparecem na nav principal)
    ficha_aluno: {
        render: renderFichaAluno,
        type: 'view'
    },
    ficha_encomenda: {
        render: renderFichaEncomenda,
        type: 'view'
    },
    consulta_encomenda: {
        render: renderConsultaEncomenda,
        type: 'view'
    },
    stock_fornecedor: {
        render: renderStockFornecedor,
        type: 'view'
    }
};

// ---------------------------------------------------------
// GLOBAL POPUP
// ---------------------------------------------------------

function showConfirm(message, title = "Confirmação") {
    return new Promise((resolve) => {
        const overlay = document.getElementById("appConfirmPopup");
        const msg = document.getElementById("appConfirmMessage");
        const ttl = document.getElementById("appConfirmTitle");
        const btnOk = document.getElementById("appConfirmOk");
        const btnCancel = document.getElementById("appConfirmCancel");

        if (!overlay || !msg || !ttl || !btnOk || !btnCancel) {
            console.error('Popup de confirmação não encontrado no DOM.');
            resolve(false);
            return;
        }

        msg.textContent = message;
        ttl.textContent = title;

        overlay.classList.remove("d-none");

        const cleanup = () => {
            overlay.classList.add("d-none");
            btnOk.onclick = null;
            btnCancel.onclick = null;
        };

        btnOk.onclick = () => { cleanup(); resolve(true); };
        btnCancel.onclick = () => { cleanup(); resolve(false); };
    });
}

// ---------------------------------------------------------
// ALERT POPUP (OK BUTTON ONLY)
// ---------------------------------------------------------

function showAlert(message, title = "Aviso") {
    return new Promise((resolve) => {
        const overlay = document.getElementById("appAlertPopup");
        const msg = document.getElementById("appAlertMessage");
        const ttl = document.getElementById("appAlertTitle");
        const btnOk = document.getElementById("appAlertOk");

        if (!overlay || !msg || !ttl || !btnOk) {
            console.error('Popup de alerta não encontrado no DOM.');
            resolve(true);
            return;
        }

        msg.textContent = message;
        ttl.textContent = title;

        overlay.classList.remove("d-none");

        const cleanup = () => {
            overlay.classList.add("d-none");
            btnOk.onclick = null;
        };

        btnOk.onclick = () => { cleanup(); resolve(true); };
    });
}

async function loadCache() {
    mainContainer.innerHTML = '<h2>A carregar dados locais...</h2>';

    try {
        const [alunos, fornecedores, livros, pedidos, encomendas] = await Promise.all([
            alunosDB.getAll(),
            fornecedoresDB.getAll(),
            livrosDB.getAll(),
            pedidosDB.getAll(),
            encomendasDB.getAll()
        ]);

        cache = {
            alunos,
            fornecedores,
            livros,
            pedidos,
            encomendas
        };
    } catch (error) {
        mainContainer.innerHTML = `<h2>Erro ao carregar os dados.</h2><p>${GENERIC_ERROR_MSG}</p>`;
        console.error('Erro fatal ao carregar cache:', error);
        throw new Error('Cache load failed');
    }
}

async function renderNav() {
    const hasComplete = cache.alunos.some(
        (aluno) => getAlunoStatus(aluno.id).text === 'COMPLETO'
    );

    mainNav.innerHTML = Object.keys(views)
        .filter((key) => views[key].type === 'module')
        .map((key) => {
            const view = views[key];
            const alertHTML =
                key === 'estado_pedidos' && hasComplete
                    ? '<span class="alert-indicator">!</span>'
                    : '';

            return `
                <button
                    class="nav-button ${key === currentView.id ? 'active' : ''}"
                    data-action="navigate"
                    data-view="${key}"
                >
                    ${view.name} ${alertHTML}
                </button>
            `;
        })
        .join('');
}

async function render() {
    const view = views[currentView.id];

    if (!view) {
        console.error(`Render failed: view "${currentView.id}" does not exist.`);
        return;
    }

    await renderNav();
    await view.render(currentView.payload);
}

window.navigate = async (id, payload = null) => {
    if (!id || !views[id]) {
        console.error(`Navigation failed: view "${id}" does not exist.`);
        return;
    }

    currentView = { id, payload };
    await render();
};

document.body.addEventListener('click', (e) => {
    const navTarget = e.target.closest('[data-action="navigate"]');

    if (navTarget) {
        e.preventDefault();
        const { view, payload } = navTarget.dataset;
        navigate(view, payload ?? null);
    }
});

async function init() {
    try {
        const yearSpan = document.getElementById('year');
        if (yearSpan) {
            yearSpan.textContent = new Date().getFullYear();
        }

        document.body.dataset.theme = localStorage.getItem('theme') || '';
        updateHeader();
        setupSettings();

        console.log('INIT START');
        console.log('URL:', location.href);

        await IndexedDBDatabase.open();

        const beforeLoad = await Promise.all([
            alunosDB.getAll(),
            fornecedoresDB.getAll(),
            livrosDB.getAll(),
            pedidosDB.getAll(),
            encomendasDB.getAll()
        ]);

        console.log('ANTES DO loadCache:', {
            alunos: beforeLoad[0].length,
            fornecedores: beforeLoad[1].length,
            livros: beforeLoad[2].length,
            pedidos: beforeLoad[3].length,
            encomendas: beforeLoad[4].length
        });

        await loadCache();

        console.log('DEPOIS DO loadCache:', {
            alunos: cache.alunos.length,
            fornecedores: cache.fornecedores.length,
            livros: cache.livros.length,
            pedidos: cache.pedidos.length,
            encomendas: cache.encomendas.length
        });

        await navigate(currentView?.id || 'alunos', currentView?.payload || null);
    } catch (error) {
        console.error('Erro no init:', error);
        mainContainer.innerHTML = `<h2>Erro ao iniciar a aplicação.</h2><p>${GENERIC_ERROR_MSG}</p>`;
    }
}

document.addEventListener('DOMContentLoaded', init);