import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getAllProductos, createProducto, updateProducto, deleteProducto } from '../../../../services/ProductoService';
import { getAllCategorias } from '../../../../services/CategoriaService';
import { useNotification } from '../../../../hooks/useNotification';
import { usePagination } from '../../../hooks/usePagination';

export const useAdminProductos = () => {
    const [productos, setProductos] = useState([]);
    const [categorias, setCategorias] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [modalType, setModalType] = useState('crear');
    const [selectedItem, setSelectedItem] = useState(null);
    const [newImages, setNewImages] = useState([]);
    const newImagesRef = useRef([]);
    const [existingImages, setExistingImages] = useState([]); // URLs from server
    const [formData, setFormData] = useState({
        nombre: '',
        precio: '',
        descripcion: '',
        disponible: true,
        id_categoria: '',
    });
    const [validated, setValidated] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const togglingProductos = useRef(new Set());

    // Inventory filters
    const [busqueda, setBusqueda] = useState('');
    const [filtroCategoria, setFiltroCategoria] = useState('');
    const [filtroDisponible, setFiltroDisponible] = useState('');

    const { toast, confirm, showSuccess, showError, hideToast, showConfirm } = useNotification();

    const loadProductos = useCallback(async () => {
        try {
            setLoading(true);
            const data = await getAllProductos();
            setProductos(data);
            setError(null);
        } catch (err) {
            console.error('Error al cargar productos:', err);
            setError('Error al cargar los productos');
        } finally {
            setLoading(false);
        }
    }, []);

    const loadCategorias = useCallback(async () => {
        try {
            const data = await getAllCategorias();
            setCategorias(data);
        } catch (err) {
            console.error('Error al cargar categorías:', err);
        }
    }, []);

    useEffect(() => {
        loadProductos();
        loadCategorias();
    }, [loadProductos, loadCategorias]);

    const revokeNewImages = useCallback(() => {
        newImagesRef.current.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl));
        newImagesRef.current = [];
    }, []);

    useEffect(() => revokeNewImages, [revokeNewImages]);

    const resetNewImages = () => {
        revokeNewImages();
        setNewImages([]);
    };

    const productosFiltrados = useMemo(() => {
        return productos.filter(p => {
            const matchBusqueda = !busqueda || p.nombre.toLowerCase().includes(busqueda.toLowerCase());
            const matchCategoria = !filtroCategoria || String(p.categoria?.id) === filtroCategoria;
            const matchDisponible = filtroDisponible === '' ? true
                : filtroDisponible === 'true' ? p.disponible : !p.disponible;
            return matchBusqueda && matchCategoria && matchDisponible;
        });
    }, [productos, busqueda, filtroCategoria, filtroDisponible]);

    const pagination = usePagination(productosFiltrados, 10);

    const handleOpenModal = (type, item = null) => {
        setModalType(type);
        resetNewImages();
        if (item) {
            setSelectedItem(item);
            setFormData({
                nombre: item.nombre,
                precio: item.precio,
                descripcion: item.descripcion || '',
                disponible: item.disponible,
                id_categoria: item.categoria?.id || '',
            });
            setExistingImages(item.imagePaths || []);
        } else {
            setSelectedItem(null);
            setFormData({ nombre: '', precio: '', descripcion: '', disponible: true, id_categoria: '' });
            setExistingImages([]);
        }
        setShowModal(true);
    };

    const handleCloseModal = () => {
        setShowModal(false);
        setSelectedItem(null);
        resetNewImages();
        setExistingImages([]);
        setValidated(false);
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleAddImages = (e) => {
        const files = Array.from(e.target.files);
        const entries = files.map(file => ({ file, previewUrl: URL.createObjectURL(file) }));
        newImagesRef.current = [...newImagesRef.current, ...entries];
        setNewImages(newImagesRef.current);
        // Reset the input so the same file can be selected again
        e.target.value = '';
    };

    const handleRemoveExistingImage = (index) => {
        setExistingImages(prev => prev.filter((_, i) => i !== index));
    };

    const handleRemoveNewImage = (index) => {
        const entry = newImages[index];
        if (!entry) return;

        URL.revokeObjectURL(entry.previewUrl);
        newImagesRef.current = newImagesRef.current.filter(image => image !== entry);
        setNewImages(newImagesRef.current);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;

        const form = e.currentTarget;
        if (form.checkValidity() === false) {
            e.stopPropagation();
            setValidated(true);
            return;
        }

        setValidated(true);
        setIsSubmitting(true);

        try {
            const data = new FormData();
            data.append('nombre', formData.nombre);
            data.append('precio', formData.precio);
            data.append('descripcion', formData.descripcion);
            data.append('disponible', formData.disponible);
            data.append('id_categoria', formData.id_categoria);

            if (modalType === 'editar') {
                // Send the existing images that should be kept
                data.append('imagePaths', JSON.stringify(existingImages));
            }

            newImages.forEach(({ file }) => data.append('imagenes', file));

            if (modalType === 'editar') {
                await updateProducto(selectedItem.id, data);
                showSuccess('Producto actualizado exitosamente');
            } else {
                await createProducto(data);
                showSuccess('Producto creado exitosamente');
            }
            handleCloseModal();
            loadProductos();
        } catch (err) {
            console.error('Error:', err);
            showError(err, 'Error al guardar el producto');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id) => {
        const confirmed = await showConfirm('¿Estás seguro de eliminar este producto?');
        if (confirmed) {
            try {
                await deleteProducto(id);
                showSuccess('Producto eliminado exitosamente');
                loadProductos();
            } catch (err) {
                console.error('Error al eliminar:', err);
                showError(err, 'Error al eliminar el producto');
            }
        }
    };

    const handleToggleDisponible = async (producto) => {
        if (togglingProductos.current.has(producto.id)) return;
        togglingProductos.current.add(producto.id);
        const disponible = !producto.disponible;
        setProductos(current => current.map(item => item.id === producto.id ? { ...item, disponible } : item));
        const data = new FormData();
        data.append('nombre', producto.nombre);
        data.append('precio', producto.precio);
        data.append('descripcion', producto.descripcion || '');
        data.append('disponible', disponible);
        data.append('id_categoria', producto.categoria?.id ?? '');
        data.append('imagePaths', JSON.stringify(producto.imagePaths || []));
        try {
            await updateProducto(producto.id, data);
            showSuccess(disponible ? 'Producto habilitado' : 'Producto marcado como agotado');
        } catch (error) {
            setProductos(current => current.map(item => item.id === producto.id ? { ...item, disponible: producto.disponible } : item));
            showError(error, 'No se pudo cambiar la disponibilidad');
        } finally {
            togglingProductos.current.delete(producto.id);
        }
    };

    return {
        productos, categorias, loading, error, showModal, modalType, formData, validated, isSubmitting,
        handleOpenModal, handleCloseModal, handleChange, handleSubmit, handleDelete, handleToggleDisponible,
        toast, confirm, hideToast,
        existingImages, newImagePreviews: newImages.map(({ previewUrl }) => previewUrl), handleAddImages,
        handleRemoveExistingImage, handleRemoveNewImage,
        busqueda, setBusqueda,
        filtroCategoria, setFiltroCategoria,
        filtroDisponible, setFiltroDisponible,
        productosFiltrados,
        pagination,
    };
};
