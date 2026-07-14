console.log('db.js loaded');

class IndexedDBDatabase {
    constructor(storeName) {
        this.storeName = storeName;
    }

    // -----------------------------
    // OPEN DATABASE (singleton)
    // -----------------------------
    static async open() {
        if (IndexedDBDatabase.db) return IndexedDBDatabase.db;

        return new Promise((resolve, reject) => {
            const request = indexedDB.open('GestEBookDB', 1);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                console.log('IndexedDB upgrade triggered.');

                const stores = ['alunos', 'fornecedores', 'livros', 'pedidos', 'encomendas'];

                stores.forEach((store) => {
                    if (!db.objectStoreNames.contains(store)) {
                        db.createObjectStore(store, {
                            keyPath: 'id',
                            autoIncrement: true
                        });
                    }
                });
            };

            request.onsuccess = (event) => {
                IndexedDBDatabase.db = event.target.result;
                console.log('IndexedDB opened successfully.');
                resolve(IndexedDBDatabase.db);
            };

            request.onerror = (event) => {
                console.error('IndexedDB open error:', event.target.error);
                reject(event.target.error);
            };
        });
    }

    // -----------------------------
    // GET STORE
    // -----------------------------
    async _store(mode = 'readonly') {
        const db = await IndexedDBDatabase.open();
        return db.transaction(this.storeName, mode).objectStore(this.storeName);
    }

    // -----------------------------
    // GET ALL
    // -----------------------------
    async getAll() {
        const store = await this._store();

        return new Promise((resolve, reject) => {
            const req = store.getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
        });
    }

    // -----------------------------
    // GET BY ID
    // -----------------------------
    async getById(id) {
        const store = await this._store();

        return new Promise((resolve, reject) => {
            const req = store.get(Number(id));
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    }

    // -----------------------------
    // INSERT (sempre sem id)
    // -----------------------------
    async insert(data) {
        const store = await this._store('readwrite');

        if ('id' in data) delete data.id;

        return new Promise((resolve, reject) => {
            const req = store.add(data);

            req.onsuccess = () => resolve({ id: req.result, ...data });
            req.onerror = () => reject(req.error);
        });
    }

    // -----------------------------
    // UPDATE (transação única)
    // -----------------------------
    async update(id, data) {
        const store = await this._store('readwrite');
        const numericId = Number(id);

        return new Promise((resolve, reject) => {
            const getReq = store.get(numericId);

            getReq.onerror = () => reject(getReq.error);

            getReq.onsuccess = () => {
                const existing = getReq.result;

                if (!existing) {
                    reject(new Error(`Registo com id ${id} não encontrado para atualização.`));
                    return;
                }

                const updated = { ...existing, ...data, id: numericId };
                const putReq = store.put(updated);

                putReq.onerror = () => reject(putReq.error);
                putReq.onsuccess = () => resolve(updated);
            };
        });
    }

    // -----------------------------
    // DELETE (transação única)
    // -----------------------------
    async delete(id) {
        const store = await this._store('readwrite');
        const numericId = Number(id);

        return new Promise((resolve, reject) => {
            const getReq = store.get(numericId);

            getReq.onerror = () => reject(getReq.error);

            getReq.onsuccess = () => {
                const existing = getReq.result;

                if (!existing) {
                    resolve(false);
                    return;
                }

                const delReq = store.delete(numericId);

                delReq.onerror = () => reject(delReq.error);
                delReq.onsuccess = () => resolve(true);
            };
        });
    }
}   // <-- ESTA CHAVE FECHA A CLASSE CORRETAMENTE

// Instâncias (fora da classe)
const alunosDB = new IndexedDBDatabase('alunos');
const fornecedoresDB = new IndexedDBDatabase('fornecedores');
const livrosDB = new IndexedDBDatabase('livros');
const pedidosDB = new IndexedDBDatabase('pedidos');
const encomendasDB = new IndexedDBDatabase('encomendas');
