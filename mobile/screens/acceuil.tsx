import React, { useState, useEffect } from 'react';

import { StatusBar } from 'react-native';
import {
    View,
    Text,
    Image,
    FlatList,
    StyleSheet,
    TouchableOpacity,
    SafeAreaView,
    Platform,
} from 'react-native';
import * as Animatable from 'react-native-animatable';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useRoute, RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons'; // Import pour l'icône plus
import { RootStackParamList } from '../types';
import VoirSimple from './VoirSimple';
import { useNavigation } from '@react-navigation/native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
interface Model3D {
    id: string;
    name: string;
    date: string;
    modelPath: any;
}

// Données initiales (maintenant utilisées pour initialiser l'état)
const INITIAL_DUMMY_MODELS: Model3D[] = [
    { id: '1', name: 'Chaise de bureau', date: '2025-06-20', modelPath: require('../assets/images/logo.jpg') },
    { id: '2', name: 'Tasse à café', date: '2025-06-20', modelPath: require('../assets/images/plus.png') },
    { id: '3', name: 'Statue antique', date: '2025-06-15', modelPath: require('../assets/images/logo.jpg') },

];

const LOGO_3D_MODEL_PATH = require('../assets/images/logo.jpg');

// Définir le type pour les paramètres de la route de cet écran
type HomeScreenRouteProp = RouteProp<RootStackParamList, 'Acceuil'>;

export default function Acceuil() {
    type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;
    const navigation = useNavigation<HomeScreenNavigationProp>();
    const route = useRoute<HomeScreenRouteProp>(); // Utiliser useRoute pour accéder aux paramètres

    // Convertir DUMMY_MODELS en un état pour pouvoir le modifier
    const [models, setModels] = useState<Model3D[]>(INITIAL_DUMMY_MODELS);

    // Utiliser useEffect pour réagir aux paramètres de navigation
    // useEffect(() => {
    //     if (route.params?.newModelData) {
    //         const { project_id, model_url, name } = route.params.newModelData; // Récupérer le nom
    //         const today = new Date().toISOString().split('T')[0]; // Date du jour au format YYYY-MM-DD

    //         const newModel: Model3D = {
    //             id: project_id, // Utiliser project_id comme ID unique
    //             name: name || `Nouveau Modèle ${project_id.substring(0, 4)}`, // Utiliser le nom fourni ou un générique
    //             date: today,
    //             modelPath: { uri: model_url }, // Passer l'URL du modèle comme URI
    //         };

    //         // Ajouter le nouveau modèle au début de la liste
    //         setModels((prevModels) => [newModel, ...prevModels]);

    //         // Nettoyer les paramètres de la route pour éviter d'ajouter le modèle à chaque fois
    //         navigation.setParams({ newModelData: undefined });
    //     }
    // }, [route.params?.newModelData]); // Dépendance sur le paramètre newModelData

    const handleAddModel = () => {
        navigation.navigate("Camera");
    };

    const handleModelCardPress = (model: Model3D) => {
        navigation.navigate("Image3d", { modelPath: model.modelPath });
    };

    // Regrouper les modèles par date (maintenant à partir de l'état 'models')
    const groupedByDate = models.reduce((acc, model) => {
        if (!acc[model.date]) acc[model.date] = [];
        acc[model.date].push(model);
        return acc;
    }, {} as Record<string, Model3D[]>);

    return (
        <SafeAreaView style={styles.container}>
            <ExpoStatusBar backgroundColor="#FDEEE1" translucent={true} />

            <Animatable.View animation="slideInDown" duration={500} style={styles.header}>

                <Text style={styles.headerTitle}>Scans</Text>
                {/* Le bouton plus est déplacé vers la barre de navigation inférieure */}
                <TouchableOpacity onPress={() => { /* Gérer l'icône de recherche ici */ }} style={styles.searchIconContainer}>
                    <Ionicons name="search" size={26} color="#0a687a" />
                </TouchableOpacity>

            </Animatable.View>
            <Animatable.View animation="fadeIn" delay={300} style={styles.contentArea}>
                <FlatList
                    data={Object.entries(models)}

                    renderItem={({ item }) => {

                        return (
                            <View style={styles.modelListContainer}>
                                <Animatable.View animation="fadeIn" delay={300} style={styles.contentArea}>
                                    <FlatList
                                        data={models}
                                        keyExtractor={(item) => item.id}
                                        numColumns={2}
                                        columnWrapperStyle={styles.row}
                                        renderItem={({ item: modelItem }) => (
                                            <View style={styles.modelWrapper}>
                                                <TouchableOpacity
                                                    style={styles.modelCard}
                                                    onPress={() => handleModelCardPress(modelItem)}
                                                >
                                                    <View style={styles.preview3D}>
                                                        <Image
                                                            source={modelItem.modelPath}
                                                            style={styles.modelImage}
                                                            resizeMode="cover"
                                                        />
                                                    </View>
                                                </TouchableOpacity>
                                                <Text style={styles.modelName}>{modelItem.name}</Text>
                                            </View>
                                        )}
                                        ListEmptyComponent={<Text style={styles.emptyList}>Aucun modèle trouvé</Text>}
                                        contentContainerStyle={styles.modelListContainer}
                                    />
                                </Animatable.View>

                            </View>

                        );
                    }}
                    ListEmptyComponent={<Text style={styles.emptyList}>Aucun modèle trouvé</Text>}
                />
            </Animatable.View>

            {/* Barre de navigation inférieure */}
            <View style={styles.bottomNavBar}>


                <TouchableOpacity onPress={handleAddModel} style={styles.plusButton}>
                    <Ionicons name="add" size={50} color="#fff" />
                </TouchableOpacity>

            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FDEEE1',
        paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
        fontFamily: 'Poppins_700Bold',
    },
    header: {
        flexDirection: 'row',
        height: 45,
        alignItems: 'center',
        paddingTop: 0,
        marginBottom: 1
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '900',          // Plus gras que 'bold'
        color: '#0a687a',
        flex: 1,
        marginLeft: 50,

    },


    searchIconContainer: {

        marginLeft: 'auto',
        marginRight: 28, // modifié ici
    },

    plusIconContainer: { // Ancienne position du bouton plus, peut être retiré si non utilisé
        padding: 6,
    },
    plusIcon: { // Ancienne icône plus, peut être retirée si non utilisée
        width: 28,
        height: 28,
        resizeMode: 'contain',
    },
    modelListContainer: {
        paddingHorizontal: 5,
        marginTop: 0,
    },

    modelWrapper: {
        width: '48%',
        marginBottom: 16,
    },


    contentArea: {
        flex: 1, // Assure que le contenu prend l'espace disponible
    },
    dateGroup: {
        marginBottom: 25,
        marginLeft: 15,
        marginRight: 15
    },
    dateLabel: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 8,
        borderBottomWidth: 1,
        borderColor: '#ccc',
        paddingBottom: 4,
        color: '#0B3948',
    },
    row: {
        justifyContent: 'space-between',
        paddingHorizontal: 10,
    },


    modelCard: {
        // flex: 1,
        borderRadius: 12,
        overflow: 'hidden',
        height: 160,
        margin: 5,
        backgroundColor: '#ffffff',
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,

    },
    preview3D: {
        flex: 1,
        justifyContent: 'flex-end',
        padding: 10,
    },
    modelName: {
        fontWeight: 'bold',
        color: '#0a687a',
        fontSize: 14,
        marginTop: 1,
        textAlign: 'center',
    },
    emptyList: {
        textAlign: 'center',
        marginTop: 50,
        color: '#888',
    },
    // Styles pour la barre de navigation inférieure
    bottomNavBar: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        // alignItems: 'center',
        // backgroundColor: '#0a687a', // Fond plus foncé
        paddingVertical: 10,
        borderTopLeftRadius: 30, // Bord arrondi en haut à gauche
        borderTopRightRadius: 30, // Bord arrondi en haut à droite
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 100, // Hauteur fixe pour la barre
    },
    modelImage: {
        width: '100%',
        height: 130,
        borderRadius: 8,
    },
    plusButton: {
        backgroundColor: '#0a687a', // Couleur du bouton plus
        width: 70,
        height: 70,
        borderRadius: 35, // Rendre le bouton parfaitement rond
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: -30, // Remonter le bouton pour qu'il chevauche la barre
        elevation: 5, // Ombre pour le bouton
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        borderWidth: 4, // Bordure pour correspondre au design
        borderColor: '#0a687a', // Couleur de la bordure de la barre nav
    },
});
