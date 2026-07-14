const sameId = (a, b) => String(a) === String(b);

const findAlunoById = (id) => cache.alunos.find((a) => sameId(a.id, id));
const findFornecedorById = (id) => cache.fornecedores.find((f) => sameId(f.id, id));
const findLivroById = (id) => cache.livros.find((l) => sameId(l.id, id));
const findEncomendaById = (id) => cache.encomendas.find((e) => sameId(e.id, id));

const getPedidosByAlunoId = (alunoId) =>
    cache.pedidos.filter((p) => sameId(p.alunoId, alunoId));

const getLivroTipo = (livroId) =>
    findLivroById(livroId)?.tipo || 'Manual';

const getAnoOptions = (selectedAno = null) => {
    const anos = Array.from({ length: 12 }, (_, i) => i + 1);
    anos.push('Profissional');

    return anos
        .map((ano) => `
            <option value="${ano}" ${String(selectedAno) === String(ano) ? 'selected' : ''}>
                ${ano}${ano !== 'Profissional' ? 'º Ano' : ''}
            </option>
        `)
        .join('');
};

const renderPagination = (containerId, state, totalItems, onPageChange) => {
    const container = document.getElementById(containerId);
    if (!container) return;

    const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);

    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <button id="prev-page" ${state.currentPage === 1 ? 'disabled' : ''}>
            &laquo; Anterior
        </button>
        <span class="page-info">Página ${state.currentPage} de ${totalPages}</span>
        <button id="next-page" ${state.currentPage === totalPages ? 'disabled' : ''}>
            Seguinte &raquo;
        </button>
    `;

    document.getElementById('prev-page')?.addEventListener('click', () => {
        if (state.currentPage > 1) {
            state.currentPage--;
            onPageChange();
        }
    });

    document.getElementById('next-page')?.addEventListener('click', () => {
        if (state.currentPage < totalPages) {
            state.currentPage++;
            onPageChange();
        }
    });
};

function getAlunoStatus(alunoId) {
    const pedidos = getPedidosByAlunoId(alunoId);

    if (pedidos.length === 0) {
        return { text: 'Sem Pedidos', class: 'neutro' };
    }

    const entregues = pedidos.filter((p) => p.estado === 'Entregue').length;

    if (entregues === pedidos.length) {
        return { text: 'FECHADO', class: 'fechado' };
    }

    if (pedidos.every((p) => p.estado === 'Atribuido' || p.estado === 'Entregue')) {
        return { text: 'COMPLETO', class: 'completo' };
    }

    if (entregues > 0 || pedidos.some((p) => p.estado === 'Atribuido')) {
        return { text: 'INCOMPLETO', class: 'incompleto' };
    }

    if (pedidos.some((p) => p.estado === 'Em Encomenda')) {
        return { text: 'EM ENCOMENDA', class: 'encomendado' };
    }

    return { text: 'PENDENTE', class: 'pendente' };
}