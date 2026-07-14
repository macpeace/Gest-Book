const GENERIC_ERROR_MSG = 'Ocorreu um erro. Verifique a base de dados local e consulte os detalhes no console (F12).';
const ITEMS_PER_PAGE = 15;

let cache = {
    alunos: [],
    fornecedores: [],
    livros: [],
    pedidos: [],
    encomendas: []
};

let currentView = {
    id: 'alunos',
    payload: null
};

let viewStates = {
    alunos: {
        filters: {},
        currentPage: 1
    },
    livros: {
        filters: {},
        currentPage: 1,
        activeTab: 'Manual'
    },
    estado_pedidos: {
        filters: {},
        currentPage: 1
    },
    encomendas: {
        filters: {},
        currentPage: 1
    }
};

const mainContainer = document.querySelector('.container');
const mainNav = document.querySelector('.main-nav');
const headerTitle = document.getElementById('header-title');

if (!mainContainer || !mainNav) {
    console.error('Estrutura base da app não encontrada (.container / .main-nav).');
}