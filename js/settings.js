// ---------------------------------------------------------
// POPUP WRAPPERS (usar sempre estes)
// ---------------------------------------------------------
async function safeConfirm(msg, title = "Confirmação") {
    return await showConfirm(msg, title);
}

async function safeAlert(msg, title = "Aviso") {
    return await showAlert(msg, title);
}

// ---------------------------------------------------------
// HEADER
// ---------------------------------------------------------
function updateHeader() {
    const libraryName = localStorage.getItem('libraryName') || 'Livraria XYZ';
    headerTitle.innerHTML = `
        <span id="library-name">${libraryName}</span>
        <span class="header-subtitle">- Gestão Livros Escolares</span>
    `;
}

// ---------------------------------------------------------
// BACKUP JSON
// ---------------------------------------------------------
async function createFullBackup() {
    const backup = {};
    for (const key in dbsToExport) {
        backup[key] = await dbsToExport[key].getAll();
    }
    return backup;
}

async function restoreFullBackup(backup) {
    for (const key in dbsToExport) {
        const existing = await dbsToExport[key].getAll();
        await Promise.all(existing.map(doc => dbsToExport[key].delete(doc.id)));

        if (backup[key]?.length > 0) {
            await Promise.all(
                backup[key].map(doc => dbsToExport[key].insert(doc))
            );
        }
    }
}

function validateImportJson(data) {
    if (!data || typeof data !== 'object') {
        throw new Error('Backup JSON inválido.');
    }

    const validKeys = ['alunos', 'fornecedores', 'livros', 'pedidos', 'encomendas'];

    for (const key of validKeys) {
        if (key in data && !Array.isArray(data[key])) {
            throw new Error(`O bloco "${key}" não é uma lista válida.`);
        }
    }

    return true;
}

// ---------------------------------------------------------
// SETTINGS MODAL
// ---------------------------------------------------------
function setupSettings() {
    const settingsModal = document.getElementById('settings-modal');
    const settingsBtn = document.getElementById('settings-btn');
    const closeButton = document.querySelector('.close-button');

    const saveHeaderNameBtn = document.getElementById('save-header-name-btn');
    const colorSwatches = document.querySelector('.color-swatches');

    const exportDatabaseBtn = document.getElementById('export-database-btn');
    const importDatabaseBtn = document.getElementById('import-database-btn');
    const importFileInput = document.getElementById('import-file-input');

    const exportExcelBtn = document.getElementById('export-excel-btn');
    const importExcelBtn = document.getElementById('import-excel-btn');
    const importZipInput = document.getElementById('import-zip-input');

    const deleteDatabaseBtn = document.getElementById('delete-database-btn');

    // abrir modal
    settingsBtn.onclick = () => {
        settingsModal.style.display = 'block';
        document.getElementById('header-name-input').value =
            localStorage.getItem('libraryName') || 'Livraria XYZ';
    };

    closeButton.onclick = () => {
        settingsModal.style.display = 'none';
    };

    window.addEventListener('click', (event) => {
        if (event.target === settingsModal) {
            settingsModal.style.display = 'none';
        }
    });

    // salvar nome
    saveHeaderNameBtn.onclick = async () => {
        const newName = document.getElementById('header-name-input').value.trim();

        if (newName) {
            localStorage.setItem('libraryName', newName);
            updateHeader();
            await safeAlert('Nome da livraria atualizado!');
        }
    };

    // tema
    colorSwatches.onclick = (e) => {
        const swatch = e.target.closest('.swatch');
        if (swatch) {
            const theme = swatch.dataset.theme || '';
            document.body.dataset.theme = theme;
            localStorage.setItem('theme', theme);
        }
    };

    // ---------------------------------------------------------
    // EXPORTAR JSON
    // ---------------------------------------------------------
    exportDatabaseBtn.onclick = async () => {
        try {
            const data = {};
            for (const key in dbsToExport) {
                data[key] = await dbsToExport[key].getAll();
            }

            const a = document.createElement('a');
            a.href = URL.createObjectURL(
                new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
            );
            a.download = `GestEBook_Backup_${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(a.href);

            await safeAlert("Backup exportado com sucesso!");
        } catch (error) {
            console.error('Erro ao exportar backup:', error);
            await safeAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    // ---------------------------------------------------------
    // IMPORTAR JSON
    // ---------------------------------------------------------
    importDatabaseBtn.onclick = () => importFileInput.click();

    importFileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();

        reader.onload = async (event) => {
            let backupBeforeImport = null;

            try {
                const importedData = JSON.parse(event.target.result);
                validateImportJson(importedData);

                if (!await safeConfirm('Tem a certeza que quer importar este backup? Todos os dados atuais serão substituídos.')) {
                    return;
                }

                backupBeforeImport = await createFullBackup();

                for (const key in dbsToExport) {
                    const existing = await dbsToExport[key].getAll();
                    await Promise.all(existing.map(doc => dbsToExport[key].delete(doc.id)));

                    if (importedData[key]?.length > 0) {
                        await Promise.all(
                            importedData[key].map(doc => {
                                const fixed = {};
                                for (const k in doc) {
                                    fixed[k] = (!isNaN(doc[k]) && doc[k] !== "") ? Number(doc[k]) : doc[k];
                                }
                                return dbsToExport[key].insert(fixed);
                            })
                        );
                    }
                }

                await safeAlert('Dados importados com sucesso! A página será recarregada.');
                location.reload();

            } catch (error) {
                console.error('Erro ao importar JSON:', error);

                if (backupBeforeImport) {
                    try {
                        await restoreFullBackup(backupBeforeImport);
                        await safeAlert('O import falhou, mas os dados anteriores foram restaurados com sucesso.');
                    } catch (restoreError) {
                        console.error('Erro ao restaurar backup após falha no import JSON:', restoreError);
                        await safeAlert('O import falhou e não foi possível restaurar automaticamente os dados anteriores.');
                    }
                } else {
                    await safeAlert('Erro ao ler ou importar o ficheiro JSON.');
                }
            } finally {
                e.target.value = '';
            }
        };

        reader.readAsText(file);
    };

    // ---------------------------------------------------------
    // EXPORTAR EXCEL (ZIP)
    // ---------------------------------------------------------
    exportExcelBtn.onclick = async () => {
        try {
            const zip = new JSZip();

            for (const key in dbsToExport) {
                const data = await dbsToExport[key].getAll();

                if (data.length > 0) {
                    const csv = Papa.unparse(data);
                    zip.file(`${key}.csv`, csv);
                }
            }

            const blob = await zip.generateAsync({ type: 'blob' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `GestEBook_Excel_Export_${new Date().toISOString().slice(0, 10)}.zip`;
            a.click();
            URL.revokeObjectURL(a.href);

            await safeAlert("Exportação Excel concluída!");
        } catch (error) {
            console.error('Erro ao exportar para Excel:', error);
            await safeAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };

    // ---------------------------------------------------------
    // IMPORTAR EXCEL (ZIP)
    // ---------------------------------------------------------
    importExcelBtn.onclick = () => importZipInput.click();

    importZipInput.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        let backupBeforeImport = null;

        try {
            const zip = await JSZip.loadAsync(file);

            if (!await safeConfirm('Importar este ficheiro ZIP? Os dados correspondentes serão substituídos.')) {
                return;
            }

            const parsedData = {};

            for (const key in dbsToExport) {
                const csvFile = zip.file(`${key}.csv`);

                if (csvFile) {
                    const csvData = await csvFile.async('string');
                    const parsed = Papa.parse(csvData, {
                        header: true,
                        skipEmptyLines: true
                    });

                    if (parsed.errors?.length > 0) {
                        throw new Error(`Erro ao ler o ficheiro ${key}.csv`);
                    }

                    parsedData[key] = (parsed.data || []).map(doc => {
                        const fixed = {};
                        for (const k in doc) {
                            fixed[k] = (!isNaN(doc[k]) && doc[k] !== "") ? Number(doc[k]) : doc[k];
                        }
                        return fixed;
                    });
                }
            }

            backupBeforeImport = await createFullBackup();

            for (const key in dbsToExport) {
                if (key in parsedData) {
                    const existing = await dbsToExport[key].getAll();
                    await Promise.all(existing.map(doc => dbsToExport[key].delete(doc.id)));

                    if (parsedData[key].length > 0) {
                        await Promise.all(parsedData[key].map(doc => dbsToExport[key].insert(doc)));
                    }
                }
            }

            await safeAlert('Dados importados do ZIP com sucesso! A página será recarregada.');
            location.reload();

        } catch (err) {
            console.error('Erro ao importar do ZIP:', err);

            if (backupBeforeImport) {
                try {
                    await restoreFullBackup(backupBeforeImport);
                    await safeAlert('O import falhou, mas os dados anteriores foram restaurados com sucesso.');
                } catch (restoreError) {
                    console.error('Erro ao restaurar backup após falha no import ZIP:', restoreError);
                    await safeAlert('O import falhou e não foi possível restaurar automaticamente os dados anteriores.');
                }
            } else {
                await safeAlert('Erro ao processar ficheiro ZIP.');
            }
        } finally {
            e.target.value = '';
        }
    };

    // ---------------------------------------------------------
    // APAGAR BD COMPLETA
    // ---------------------------------------------------------
    deleteDatabaseBtn.onclick = async () => {
        console.warn('DELETE DATABASE BUTTON EXECUTED');

        if (!await safeConfirm('TEM A CERTEZA? Esta ação é irreversível e apagará TODOS os dados da BD local.')) {
            return;
        }

        if (!await safeConfirm('CONFIRMAÇÃO FINAL: Todos os alunos, fornecedores, livros, pedidos e encomendas serão apagados permanentemente da BD local. Deseja continuar?')) {
            return;
        }

        try {
            const db = await IndexedDBDatabase.open();
            const storeNames = Array.from(db.objectStoreNames);

            await Promise.all(
                storeNames.map((name) => {
                    return new Promise((resolve, reject) => {
                        const tx = db.transaction(name, 'readwrite');
                        const store = tx.objectStore(name);
                        const req = store.clear();

                        req.onsuccess = () => resolve(true);
                        req.onerror = () => reject(req.error);
                    });
                })
            );

            await safeAlert('Todos os dados foram apagados da BD local. A página será recarregada.');
            location.reload();

        } catch (error) {
            console.error('Erro ao apagar dados da base de dados:', error);
            await safeAlert(GENERIC_ERROR_MSG, "Erro");
        }
    };
}

// ---------------------------------------------------------
// DB EXPORT MAP
// ---------------------------------------------------------
const dbsToExport = {
    alunos: alunosDB,
    fornecedores: fornecedoresDB,
    livros: livrosDB,
    pedidos: pedidosDB,
    encomendas: encomendasDB
};

// ---------------------------------------------------------
// FULLSCREEN
// ---------------------------------------------------------
document.getElementById("btnFullscreen").addEventListener("click", function () {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
        localStorage.setItem("inoxpa_fullscreen", "1");
    } else {
        document.exitFullscreen();
        localStorage.setItem("inoxpa_fullscreen", "0");
    }
});


    