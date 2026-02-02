"use client"; // Falls du den App Router nutzt

import styles from "./page.module.css";
import "./globals.css";

import * as d3 from "d3";
import { useRef, useEffect, useState } from "react";
import Footer from "./components/Footer";
import SliderButtonGroup from "./components/SliderButtonGroup";
import { supabase } from "./lib/supabase";


export default function Home() {
    // Recommended genes to display first
    const recommendedMouseGenes = [
        'Cry1', 'Cry2', 'Csnk1d', 'Csnk1e', 'Bmal1', 'Npas2', 'Per1', 'Per2', 'Per3',
        'Bhlhe40', 'Bhlhe41', 'Nr1d1', 'Nr1d2', 'Clock', 'Odc1', 'Abhd5', 'Rbm3',
        'Cx3cr1', 'Tspan4', 'Lilra5', 'Irs2', 'Hnrnpdl', 'Ppia', 'Cyp51a1', 'Phc2',
        'Nid1', 'Clec4e', 'Irak3', 'Dhrs9', 'Fkbp4'
    ];
    
    const recommendedHumanGenes = [
        'CRY1', 'CRY2', 'CSNK1D', 'CSNK1E', 'BMAL1', 'NPAS2', 'PER1', 'PER2', 'PER3',
        'BHLHE40', 'BHLHE41', 'NR1D1', 'NR1D2', 'CLOCK', 'ODC1', 'ABHD5', 'RBM3',
        'CX3CR1', 'TSPAN4', 'LILRA5', 'IRS2', 'HNRNPDL', 'PPIA', 'CYP51A1', 'PHC2',
        'NID1', 'CLEC4E', 'IRAK3', 'DHRS9', 'FKBP4'
    ];
    
    const [selectedSpecies, setSelectedSpecies] = useState(null); // "mouse" or "human"
    const [selectedTimeType, setSelectedTimeType] = useState("internal"); // "internal" or "external" for human data
    const [studySearchTerm, setStudySearchTerm] = useState("");
    const [availableStudies, setAvailableStudies] = useState([]);
    const [selectedStudy, setSelectedStudy] = useState(null);
    const [selectedStudyId, setSelectedStudyId] = useState(null); // Store study UUID
    const [availableTissues, setAvailableTissues] = useState([]);
    const [selectedTissue, setSelectedTissue] = useState(null);
    const [selectedTissueId, setSelectedTissueId] = useState(null); // Store tissue UUID
    const [availableConditions, setAvailableConditions] = useState([]);
    const [selectedCondition, setSelectedCondition] = useState(null);
    const [selectedConditionId, setSelectedConditionId] = useState(null); // Store condition UUID
    const [availableGenes, setAvailableGenes] = useState([]);
    const [selectedGenes, setSelectedGenes] = useState([]); // Array of objects: {gene: string, study: string, tissue: string, condition: string}
    const [searchTerm, setSearchTerm] = useState(""); // Suchbegriff
    const [showSineCurve, setShowSineCurve] = useState(true); // Sinuskurve standardmäßig sichtbar
    const [showPatientGraphs, setShowPatientGraphs] = useState(true); // Patient graphs visible by default for human data
    const [sineParams, setSineParams] = useState({}); // Speichert die Sinus-Parameter: {uniqueKey: {amplitude, phase, base, pvalue, feature_id?}, ...}
    const [errorBarData, setErrorBarData] = useState({}); // Speichert die Error Bar Daten: {uniqueKey: [{ZT_timepoint, mean_expression, st_error}, ...]}
    const [patientData, setPatientData] = useState({}); // Speichert die Patient Daten für Human: {feature_id: {patientId: [{int_timepoint, expression}, ...]}, ...}
    const [geneColorMap, setGeneColorMap] = useState({}); // Maps uniqueKey to color index: {uniqueKey: colorIndex}
    const [loading, setLoading] = useState(false);
    const [showNormalizedGraph, setShowNormalizedGraph] = useState(false); // Accordion state for normalized graph
    const [isInitialLoad, setIsInitialLoad] = useState(true); // Track if we're loading from URL
    // Pop-up state - each pop-up has its own state
    const [activePopUp, setActivePopUp] = useState(null); // { type: 'how-to-use' | 'study' | 'tissue' | 'condition' | 'all-studies', title: string, content: string | JSX }
    const [allStudiesForPopUp, setAllStudiesForPopUp] = useState([]); // All studies for the pop-up, filtered by species
    const [studyPopUpSearchTerm, setStudyPopUpSearchTerm] = useState(""); // Search term for filtering studies in the popup

    // Helper function to update URL based on species and study (without navigation)
    const updateURL = (species, study) => {
        if (typeof window === 'undefined') return;
        
        let newPath = '/';
        if (species && study) {
            const encodedStudy = encodeURIComponent(study);
            newPath = `/${species}/${encodedStudy}`;
        } else if (species) {
            newPath = `/${species}`;
        }
        
        // Update URL without navigation using history API
        window.history.replaceState({}, '', newPath);
    };

    // Read URL on mount and set filters
    useEffect(() => {
        if (typeof window === 'undefined') return;
        
        const pathSegments = window.location.pathname.split('/').filter(Boolean);
        
        if (pathSegments.length >= 1) {
            const speciesFromURL = pathSegments[0];
            if (speciesFromURL === 'mouse' || speciesFromURL === 'human') {
                setIsInitialLoad(true);
                setSelectedSpecies(speciesFromURL);
                
                if (pathSegments.length >= 2) {
                    const studyFromURL = decodeURIComponent(pathSegments[1]);
                    // Search for the study and set it - try exact match first, then partial
                    const findAndSetStudy = async () => {
                        try {
                            // First try exact match
                            let { data: studiesData, error } = await supabase
                                .from('studies')
                                .select('id, study_name')
                                .eq('species', speciesFromURL)
                                .eq('study_name', studyFromURL)
                                .limit(1);
                            
                            // If no exact match, try case-insensitive match
                            if ((!studiesData || studiesData.length === 0) && !error) {
                                const { data: studiesDataPartial, error: errorPartial } = await supabase
                                    .from('studies')
                                    .select('id, study_name')
                                    .eq('species', speciesFromURL)
                                    .ilike('study_name', studyFromURL)
                                    .limit(1);
                                
                                studiesData = studiesDataPartial;
                                error = errorPartial;
                            }
                            
                            if (!error && studiesData && studiesData.length > 0) {
                                const study = studiesData[0];
                                setSelectedStudy(study.study_name);
                                setSelectedStudyId(study.id);
                            }
                        } catch (err) {
                            console.error('Error loading study from URL:', err);
                        } finally {
                            setIsInitialLoad(false);
                        }
                    };
                    findAndSetStudy();
                } else {
                    setIsInitialLoad(false);
                }
            } else {
                setIsInitialLoad(false);
            }
        } else {
            setIsInitialLoad(false);
        }
    }, []);

    // Handle browser back/forward navigation
    useEffect(() => {
        if (typeof window === 'undefined') return;
        
        const handlePopState = () => {
            setIsInitialLoad(true);
            const pathSegments = window.location.pathname.split('/').filter(Boolean);
            
            if (pathSegments.length >= 1) {
                const speciesFromURL = pathSegments[0];
                if (speciesFromURL === 'mouse' || speciesFromURL === 'human') {
                    setSelectedSpecies(speciesFromURL);
                    
                    if (pathSegments.length >= 2) {
                        const studyFromURL = decodeURIComponent(pathSegments[1]);
                        const findAndSetStudy = async () => {
                            try {
                                let { data: studiesData, error } = await supabase
                                    .from('studies')
                                    .select('id, study_name')
                                    .eq('species', speciesFromURL)
                                    .eq('study_name', studyFromURL)
                                    .limit(1);
                                
                                if ((!studiesData || studiesData.length === 0) && !error) {
                                    const { data: studiesDataPartial, error: errorPartial } = await supabase
                                        .from('studies')
                                        .select('id, study_name')
                                        .eq('species', speciesFromURL)
                                        .ilike('study_name', studyFromURL)
                                        .limit(1);
                                    
                                    studiesData = studiesDataPartial;
                                    error = errorPartial;
                                }
                                
                                if (!error && studiesData && studiesData.length > 0) {
                                    const study = studiesData[0];
                                    setSelectedStudy(study.study_name);
                                    setSelectedStudyId(study.id);
                                }
                            } catch (err) {
                                console.error('Error loading study from URL:', err);
                            } finally {
                                setIsInitialLoad(false);
                            }
                        };
                        findAndSetStudy();
                    } else {
                        setSelectedStudy(null);
                        setSelectedStudyId(null);
                        setIsInitialLoad(false);
                    }
                } else {
                    setSelectedSpecies(null);
                    setIsInitialLoad(false);
                }
            } else {
                setSelectedSpecies(null);
                setSelectedStudy(null);
                setSelectedStudyId(null);
                setIsInitialLoad(false);
            }
        };
        
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    // Update URL when species, study, or selectedGenes changes (but not on initial load)
    useEffect(() => {
        if (!isInitialLoad) {
            // Check if there are multiple genes from different studies
            if (selectedGenes.length > 0) {
                const uniqueStudies = new Set(selectedGenes.map(sg => sg.study));
                // If genes from multiple studies, only show species in URL
                if (uniqueStudies.size > 1) {
                    updateURL(selectedSpecies, null);
                } else if (uniqueStudies.size === 1) {
                    // All genes from same study, show that study in URL
                    const studyName = Array.from(uniqueStudies)[0];
                    updateURL(selectedSpecies, studyName);
                } else {
                    // No genes selected, use current study selection
                    updateURL(selectedSpecies, selectedStudy);
                }
            } else {
                // No genes selected, use current study selection
                updateURL(selectedSpecies, selectedStudy);
            }
        }
    }, [selectedSpecies, selectedStudy, selectedGenes, isInitialLoad]);

    // Helper function to create unique key for gene data storage
    const getGeneKey = (gene, study, tissue, condition) => {
        return `${gene}::${study}::${tissue}::${condition}`;
    };

    // Helper functions to get display names
    const getStudyDisplayName = (studyName) => {
        const study = availableStudies.find(s => s.name === studyName);
        return study ? study.displayName : studyName;
    };

    const getTissueDisplayName = (tissueName) => {
        const tissue = availableTissues.find(t => t.name === tissueName);
        return tissue ? tissue.displayName : tissueName;
    };

    const getConditionDisplayName = (conditionName) => {
        const condition = availableConditions.find(c => c.name === conditionName);
        return condition ? condition.displayName : conditionName;
    };

    // Helper function to get or assign color for a gene
    const getGeneColor = (uniqueKey) => {
        // If gene already has a color assigned, return it
        if (geneColorMap[uniqueKey] !== undefined) {
            return geneColorMap[uniqueKey];
        }
        
        // Find the first available color (not currently in use)
        const usedColorIndices = new Set(Object.values(geneColorMap));
        let availableColorIndex = 0;
        for (let i = 0; i < geneColors.length; i++) {
            if (!usedColorIndices.has(i)) {
                availableColorIndex = i;
                break;
            }
        }
        
        // Assign the color to this gene
        setGeneColorMap(prev => ({
            ...prev,
            [uniqueKey]: availableColorIndex
        }));
        
        return availableColorIndex;
    };
    const svgRef = useRef(null);
    const normalizedSvgRef = useRef(null);
    const popUpRef = useRef(null);

    // Pre-defined colors for up to 10 genes
    const geneColors = [
        "#007AFF", // Blue
        "#FF8800", // Orange
        "#34C759", // Green
        "#FF2D55", // Pink
        "#FCD200", // Yellow
        "#CF46ED", // Magenta
        "#FF3B30", // Red
        "#7EB416", // Olive
        "#57559B", // Purple
        "#A73F64"  // Wine
    ];


    // Validation tool to list all available tables
    const validateSupabaseTables = async () => {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://qqhxucfglymkxtxtxisi.supabase.co';
        const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_0XlC2Ief77Tnfx9gYleYxw_u8ixLsYh';
                
        let tableNames = [];

        const { data, error } = await supabase.rpc('list_tables')

        if (error) {
            console.error(error)
        } else {
            console.log(data)
        }
    };

    // Load studies on mount and search based on search term and species - always show preview
    useEffect(() => {
        const searchStudies = async () => {
            if (!supabase || !selectedSpecies) {
                setAvailableStudies([]);
                return;
            }

            try {
                let query = supabase
                    .from('studies')
                    .select('study_name, descriptive_name, species, description')
                    .eq('species', selectedSpecies)
                    .order('study_name', { ascending: true });

                // Add search filter if search term is provided
                if (studySearchTerm && studySearchTerm.trim() !== '') {
                    query = query.ilike('study_name', `%${studySearchTerm.trim()}%`);
                }

                // Remove limit to get all matching studies (filtering happens client-side for preview)
                const { data: studiesData, error } = await query;

                if (!error && studiesData && studiesData.length > 0) {
                    // Create map to get descriptive_name and description for each unique study_name
                    const studyMap = new Map();
                    studiesData.forEach(row => {
                        if (row.study_name && String(row.study_name).trim() !== '') {
                            if (!studyMap.has(row.study_name)) {
                                studyMap.set(row.study_name, {
                                    name: row.study_name,
                                    displayName: row.descriptive_name || row.study_name,
                                    description: row.description || null
                                });
                            }
                        }
                    });
                    
                    // Convert to array and sort by study_name
                    const uniqueStudies = Array.from(studyMap.values())
                        .sort((a, b) => a.name.localeCompare(b.name));

                    setAvailableStudies(uniqueStudies);
                    console.log(`Found ${uniqueStudies.length} studies matching "${studySearchTerm || 'all'}"`);
                } else if (error) {
                    console.error("Error searching studies:", error);
                    setAvailableStudies([]);
                } else {
                    setAvailableStudies([]);
                }
            } catch (error) {
                console.error("Error searching studies:", error);
                setAvailableStudies([]);
            }
        };

        // Load immediately on mount, debounce when search term changes
        if (studySearchTerm === '') {
            searchStudies();
        } else {
            // Debounce search to avoid too many queries
            const timeoutId = setTimeout(() => {
                searchStudies();
            }, 300);

            return () => clearTimeout(timeoutId);
        }
    }, [studySearchTerm, selectedSpecies]);

    // Clear selections when species changes
    useEffect(() => {
        if (selectedSpecies) {
            setSelectedStudy(null);
            setSelectedStudyId(null);
            setSelectedTissue(null);
            setSelectedTissueId(null);
            setSelectedCondition(null);
            setSelectedConditionId(null);
            setSelectedGenes([]);
            setStudySearchTerm("");
            // Clear color assignments when switching species
            setGeneColorMap({});
        }
    }, [selectedSpecies]);

    // Load available tissues filtered by selected study using study_tissues table
    useEffect(() => {
        const loadAvailableTissues = async () => {
            if (!supabase || !selectedStudy || !selectedStudyId) {
                setAvailableTissues([]);
                setSelectedTissue(null);
                setSelectedTissueId(null);
                return;
            }

            try {
                // Get tissue IDs from study_tissues table
                const { data: studyTissuesData, error: studyTissuesError } = await supabase
                    .from('study_tissues')
                    .select('tissues_id')
                    .eq('studies_id', selectedStudyId);
    
                if (studyTissuesError) {
                    console.error("Error loading study_tissues:", studyTissuesError);
                    setAvailableTissues([]);
                        return;
                    }
    
                if (!studyTissuesData || studyTissuesData.length === 0) {
                    setAvailableTissues([]);
                    return;
                }

                // Get unique tissue IDs
                const tissueIds = [...new Set(studyTissuesData.map(row => row.tissues_id))];

                // Get tissue names from tissues table
                const { data: tissuesData, error: tissuesError } = await supabase
                    .from('tissues')
                    .select('id, tissue_name, descriptive_name, description')
                    .in('id', tissueIds);

                if (tissuesError) {
                    console.error("Error loading tissues:", tissuesError);
                    setAvailableTissues([]);
                    return;
                }

                if (tissuesData && tissuesData.length > 0) {
                    const tissues = tissuesData
                        .map(row => ({ 
                            id: row.id, 
                            name: row.tissue_name,
                            displayName: row.descriptive_name || row.tissue_name,
                            description: row.description || null
                        }))
                        .filter(tissue => tissue.name && String(tissue.name).trim() !== '')
                        .sort((a, b) => a.name.localeCompare(b.name));

                    setAvailableTissues(tissues);
                    console.log(`Loaded ${tissues.length} tissues for study "${selectedStudy}"`);
                    
                    // Auto-select first tissue if available
                    if (tissues.length > 0 && !selectedTissue) {
                        setSelectedTissue(tissues[0].name);
                        setSelectedTissueId(tissues[0].id);
                    }
                } else {
                    setAvailableTissues([]);
                }
            } catch (error) {
                console.error("Error loading available tissues:", error);
                setAvailableTissues([]);
            }
        };

        loadAvailableTissues();
    }, [selectedStudy, selectedStudyId]);

    // Load available conditions filtered by selected study using study_conditions table
    useEffect(() => {
        const loadAvailableConditions = async () => {
            if (!supabase || !selectedStudy || !selectedStudyId) {
                setAvailableConditions([]);
                setSelectedCondition(null);
                setSelectedConditionId(null);
                return;
            }

            try {
                // Get condition IDs from study_conditions table
                const { data: studyConditionsData, error: studyConditionsError } = await supabase
                    .from('study_conditions')
                    .select('conditions_id')
                    .eq('studies_id', selectedStudyId);

                if (studyConditionsError) {
                    console.error("Error loading study_conditions:", studyConditionsError);
                    setAvailableConditions([]);
                    return;
                }

                if (!studyConditionsData || studyConditionsData.length === 0) {
                    setAvailableConditions([]);
                    return;
                }

                // Get unique condition IDs
                const conditionIds = [...new Set(studyConditionsData.map(row => row.conditions_id))];

                // Get condition names from conditions table
                const { data: conditionsData, error: conditionsError } = await supabase
                    .from('conditions')
                    .select('id, condition_name, descriptive_name, description')
                    .in('id', conditionIds);

                if (conditionsError) {
                    console.error("Error loading conditions:", conditionsError);
                    setAvailableConditions([]);
                    return;
                }

                if (conditionsData && conditionsData.length > 0) {
                    const conditions = conditionsData
                        .map(row => ({ 
                            id: row.id, 
                            name: row.condition_name,
                            displayName: row.descriptive_name || row.condition_name,
                            description: row.description || null
                        }))
                        .filter(condition => condition.name && String(condition.name).trim() !== '')
                        .sort((a, b) => a.name.localeCompare(b.name));

                    setAvailableConditions(conditions);
                    console.log(`Loaded ${conditions.length} conditions for study "${selectedStudy}"`);
                    
                    // Auto-select first condition if available
                    if (conditions.length > 0 && !selectedCondition) {
                        setSelectedCondition(conditions[0].name);
                        setSelectedConditionId(conditions[0].id);
                    }
                } else {
                    setAvailableConditions([]);
                }
            } catch (error) {
                console.error("Error loading available conditions:", error);
                setAvailableConditions([]);
        }
    };

        loadAvailableConditions();
    }, [selectedStudy, selectedStudyId]);

    // Load available genes filtered by study, tissue, condition and search term using names
    useEffect(() => {
        // Clear available genes immediately when filters change
        if (!selectedStudy || !selectedTissue || !selectedCondition) {
            setAvailableGenes([]);
            return;
        }

        // Clear genes immediately when filters change (before async query completes)
        setAvailableGenes([]);

        const loadAvailableGenes = async (searchQuery = '') => {
            if (!supabase || !selectedStudy || !selectedTissue || !selectedCondition) {
                setAvailableGenes([]);
                return;
            }

            try {
                // Use different table based on species
                const tableName = selectedSpecies === 'human' ? 'human_gene_features' : 'mouse_gene_features';
                
                // Get sample data to detect column names
                const { data: sampleData, error: sampleError } = await supabase
                    .from(tableName)
                    .select('*')
                    .limit(1);
                
                if (sampleError || !sampleData || sampleData.length === 0) {
                    console.warn(`Could not access ${tableName} table`);
                    setAvailableGenes([]);
                    return;
                }

                const columns = Object.keys(sampleData[0]);
                
                // Detect column names - should be name columns (study_name, tissue_name, condition_name)
                const conditionCol = columns.find(col => 
                    col.toLowerCase() === 'condition_name' || 
                    col.toLowerCase().includes('condition')
                );
                const studyCol = columns.find(col => 
                    col.toLowerCase() === 'study_name' || 
                    col.toLowerCase().includes('study')
                );
                const tissueCol = columns.find(col => 
                    col.toLowerCase() === 'tissue_name' || 
                    col.toLowerCase().includes('tissue')
                );

                if (!conditionCol || !studyCol || !tissueCol) {
                    console.warn(`Could not find required name columns in ${tableName} table. Available columns:`, columns);
                    setAvailableGenes([]);
                    return;
                }

                // Get recommended genes list based on species
                const recommendedGenes = selectedSpecies === 'human' ? recommendedHumanGenes : recommendedMouseGenes;
                
                console.log(`[Gene Search] Filtering genes by:`, {
                    study: selectedStudy,
                    tissue: selectedTissue,
                    condition: selectedCondition,
                    searchQuery: searchQuery || '(none)',
                    recommendedGenesCount: recommendedGenes.length
                });

                // First, query directly for each recommended gene to see if it exists
                const recommendedGeneQueries = recommendedGenes.map(recGene => {
                    let query = supabase
                        .from(tableName)
                        .select('gene_name')
                        .eq(studyCol, selectedStudy)
                        .eq(tissueCol, selectedTissue)
                        .eq(conditionCol, selectedCondition)
                        .ilike('gene_name', recGene.trim())
                        .limit(1);
                    
                    return query;
                });
                
                // Execute all recommended gene queries in parallel
                const recommendedResults = await Promise.all(recommendedGeneQueries);
                
                // Process recommended gene results
                const recommended = [];
                const foundRecommendedGenes = new Set();
                
                recommendedResults.forEach((result, index) => {
                    if (!result.error && result.data && result.data.length > 0) {
                        const geneName = result.data[0].gene_name;
                        if (geneName && String(geneName).trim() !== '') {
                            const gene = String(geneName).trim();
                            // Check if it matches search query if provided
                            if (!searchQuery || searchQuery.trim() === '' || 
                                gene.toLowerCase().includes(searchQuery.toLowerCase().trim())) {
                                recommended.push({
                                    gene: gene,
                                    index: index
                                });
                                foundRecommendedGenes.add(gene.toLowerCase());
                            }
                        }
                    }
                });
                
                // Sort recommended genes by their order in the recommended list
                recommended.sort((a, b) => a.index - b.index);
                const recommendedGeneNames = recommended.map(item => item.gene);
                
                console.log(`[Gene Search] Found ${recommendedGeneNames.length} recommended genes:`, recommendedGeneNames);
                
                // Now query for all other genes (non-recommended ones)
                let query = supabase
                    .from(tableName)
                    .select('gene_name')
                    .eq(studyCol, selectedStudy)
                    .eq(tissueCol, selectedTissue)
                    .eq(conditionCol, selectedCondition);

                // Add search filter if search term is provided
                if (searchQuery && searchQuery.trim() !== '') {
                    query = query.ilike('gene_name', `%${searchQuery.trim()}%`);
                }

                // Get all other genes (we'll filter out recommended ones)
                const { data: allGenesData, error } = await query.limit(10000);

                if (!error && allGenesData && allGenesData.length > 0) {
                    // Extract unique gene names, excluding recommended ones
                    const others = allGenesData
                        .map(row => row.gene_name)
                        .filter(gene => gene && String(gene).trim() !== '')
                        .map(gene => String(gene).trim())
                        .filter(gene => !foundRecommendedGenes.has(gene.toLowerCase())) // Exclude recommended genes
                        .filter((gene, index, self) => self.indexOf(gene) === index) // Remove duplicates
                        .sort((a, b) => a.localeCompare(b)); // Sort alphabetically
                    
                    console.log(`[Gene Search] Other genes found: ${others.length}`);
                    
                    // Combine: recommended first, then others
                    const genes = [...recommendedGeneNames, ...others];

                    setAvailableGenes(genes);
                    console.log(`[Gene Search] Loaded ${genes.length} genes for study "${selectedStudy}", tissue "${selectedTissue}", condition "${selectedCondition}"${searchQuery ? ` matching "${searchQuery}"` : ''}`);
                    console.log(`[Gene Search] Recommended genes found: ${recommendedGeneNames.length}`, recommendedGeneNames);
                    console.log(`[Gene Search] Other genes: ${others.length}`);
                    console.log(`[Gene Search] First 20 gene names:`, genes.slice(0, 20));
                    
                    // Keep selected genes even if they're not in current search results
                    // This allows users to select genes from different searches
                } else if (error) {
                    console.error(`[Gene Search] Error loading other genes from ${tableName}:`, error);
                    // Still show recommended genes even if there's an error loading others
                    if (recommendedGeneNames.length > 0) {
                        setAvailableGenes(recommendedGeneNames);
                    } else {
                        setAvailableGenes([]);
                    }
                } else {
                    // No other genes found, but still show recommended ones if any
                    if (recommendedGeneNames.length > 0) {
                        setAvailableGenes(recommendedGeneNames);
                        console.log(`[Gene Search] No other genes found, showing ${recommendedGeneNames.length} recommended genes`);
                    } else {
                        console.log(`[Gene Search] No genes found for study "${selectedStudy}", tissue "${selectedTissue}", condition "${selectedCondition}"`);
                        setAvailableGenes([]);
                    }
                }
            } catch (error) {
                console.error("Error loading available genes:", error);
                setAvailableGenes([]);
            }
        };

        // Debounce search to avoid too many queries
        const timeoutId = setTimeout(() => {
            loadAvailableGenes(searchTerm);
        }, 300); // Wait 300ms after user stops typing

        return () => clearTimeout(timeoutId);
    }, [selectedStudy, selectedTissue, selectedCondition, searchTerm, selectedSpecies]);

    // Load sine parameters from mouse_gene_features or human_gene_features table when gene, study, tissue, and condition are selected using names
    const loadGeneFeatures = async (geneName, studyName, tissueName, conditionName) => {
        if (!geneName || !studyName || !tissueName || !conditionName || !supabase) {
            // Remove this gene's params if inputs are invalid
            const uniqueKey = getGeneKey(geneName, studyName, tissueName, conditionName);
            setSineParams(prev => {
                const updated = { ...prev };
                delete updated[uniqueKey];
                return updated;
            });
            return;
        }
        
        const uniqueKey = getGeneKey(geneName, studyName, tissueName, conditionName);
        
        setLoading(true);
        try {
            // Use different table and columns based on species
            const tableName = selectedSpecies === 'human' ? 'human_gene_features' : 'mouse_gene_features';
            // For human data, use time type to determine column suffix (_int or _ext)
            const suffix = selectedSpecies === 'human' && selectedTimeType === 'external' ? '_ext' : '_int';
            const offsetCol = selectedSpecies === 'human' ? `offset${suffix}` : 'offset';
            const amplitudeCol = selectedSpecies === 'human' ? `amplitude${suffix}` : 'amplitude';
            const phaseCol = selectedSpecies === 'human' ? `phase${suffix}` : 'phase';
            const pValueCol = selectedSpecies === 'human' ? `p_value${suffix}` : 'p_value';
            
            // Get sample data to detect column names
            const { data: sampleData, error: sampleError } = await supabase
                .from(tableName)
                .select('*')
                .limit(1);
            
            if (sampleError || !sampleData || sampleData.length === 0) {
                console.error(`Could not access ${tableName} table`);
                // Remove this gene's params on error
                setSineParams(prev => {
                    const updated = { ...prev };
                    delete updated[uniqueKey];
                    return updated;
                });
                setLoading(false);
                return;
            }

            const columns = Object.keys(sampleData[0]);
            
            // Detect column names - should be name columns (study_name, tissue_name, condition_name)
            const conditionCol = columns.find(col => 
                col.toLowerCase() === 'condition_name' || 
                col.toLowerCase().includes('condition')
            );
            const studyCol = columns.find(col => 
                col.toLowerCase() === 'study_name' || 
                col.toLowerCase().includes('study')
            );
            const tissueCol = columns.find(col => 
                col.toLowerCase() === 'tissue_name' || 
                col.toLowerCase().includes('tissue')
            );

            if (!conditionCol || !studyCol || !tissueCol) {
                console.error(`Could not find required name columns in ${tableName} table. Available columns:`, columns);
                // Remove this gene's params on error
                setSineParams(prev => {
                    const updated = { ...prev };
                    delete updated[uniqueKey];
                    return updated;
                });
                setLoading(false);
                return;
            }

            // Detect feature_id column for human data
            const featureIdCol = selectedSpecies === 'human' ? columns.find(col => 
                col.toLowerCase() === 'feature_id' || 
                col.toLowerCase().includes('feature')
            ) : null;

            // Query using names - limit to 1 to get only the first matching row (handles duplicates)
            // For human data, also select feature_id
            const selectColumns = selectedSpecies === 'human' && featureIdCol
                ? `gene_name, ${offsetCol}, ${amplitudeCol}, ${phaseCol}, ${pValueCol}, ${featureIdCol}`
                : `gene_name, ${offsetCol}, ${amplitudeCol}, ${phaseCol}, ${pValueCol}`;
            
            const { data: mouse_gene_featuresDataArray, error } = await supabase
                .from(tableName)
                .select(selectColumns)
                .eq('gene_name', geneName)
                .eq(studyCol, studyName)
                .eq(tissueCol, tissueName)
                .eq(conditionCol, conditionName)
                .limit(1);
            
            // Get the first row if multiple exist
            const mouse_gene_featuresData = mouse_gene_featuresDataArray && mouse_gene_featuresDataArray.length > 0 
                ? mouse_gene_featuresDataArray[0] 
                : null;

            if (error) {
                console.error("Error loading gene features:", error);
                // Don't clear all params, just remove this gene's params
                setSineParams(prev => {
                    const updated = { ...prev };
                    delete updated[uniqueKey];
                    return updated;
                });
            } else if (mouse_gene_featuresData) {
                // Store params with unique key (gene + study + tissue + condition)
                // Use the correct column names based on species
                const params = {
                    amplitude: parseFloat(mouse_gene_featuresData[amplitudeCol] || 0),
                    phase: parseFloat(mouse_gene_featuresData[phaseCol] || 0),
                    base: parseFloat(mouse_gene_featuresData[offsetCol] || 0), // offset is used as base/MESOR
                    pvalue: parseFloat(mouse_gene_featuresData[pValueCol] || 0)
                };
                
                // For human data, also store feature_id and load patient data
                if (selectedSpecies === 'human' && featureIdCol && mouse_gene_featuresData[featureIdCol]) {
                    const featureId = mouse_gene_featuresData[featureIdCol];
                    params.feature_id = featureId;
                    
                    // Load patient data immediately with the feature_id
                    loadPatientData(featureId);
                }
                
                setSineParams(prev => ({
                    ...prev,
                    [uniqueKey]: params
                }));
            }
        } catch (error) {
            console.error("Error loading gene features:", error);
            // Don't clear all params on error, just remove this gene's params
            setSineParams(prev => {
                const updated = { ...prev };
                delete updated[uniqueKey];
                return updated;
            });
        } finally {
            setLoading(false);
        }
    };

    // Load patient data from human_gene_expression table (only for human data)
    // Uses feature_id directly - passed as parameter (from loadGeneFeatures)
    const loadPatientData = async (featureId) => {
        if (!featureId || !supabase) {
            console.warn(`⚠️ [Patient Data] Invalid feature_id: "${featureId}"`);
            return;
        }

        // Only load patient data for human data
        if (selectedSpecies !== 'human') {
            return;
        }

        console.log(`[Patient Data] Loading patient data for feature_id: "${featureId}"`);

        try {
            // Query human_gene_expression table using the feature_id
            const { data: sampleExpressionData, error: sampleExpressionError } = await supabase
                .from('human_gene_expression')
                .select('*')
                .limit(1);
            
            if (sampleExpressionError || !sampleExpressionData || sampleExpressionData.length === 0) {
                console.warn("⚠️ [Patient Data] Could not access human_gene_expression table", sampleExpressionError);
                return;
            }

            const expressionColumns = Object.keys(sampleExpressionData[0]);
            
            // Detect column names in human_gene_expression table
            const expressionFeatureIdCol = expressionColumns.find(col => 
                col.toLowerCase() === 'feature_id' || 
                col.toLowerCase().includes('feature')
            );
            // Find both timepoint columns (ext_timepoint and int_timepoint) - like in test.js where both are stored
            const extTimepointCol = expressionColumns.find(col => 
                col.toLowerCase() === 'ext_timepoint' || 
                col.toLowerCase().includes('ext_timepoint')
            ) || expressionColumns.find(col => 
                col.toLowerCase().includes('ext') && col.toLowerCase().includes('timepoint')
            );
            const intTimepointCol = expressionColumns.find(col => 
                col.toLowerCase() === 'int_timepoint' || 
                col.toLowerCase().includes('int_timepoint')
            ) || expressionColumns.find(col => 
                col.toLowerCase().includes('int') && col.toLowerCase().includes('timepoint')
            );
            // Fallback if exact names not found
            const timepointCol = extTimepointCol || intTimepointCol || expressionColumns.find(col => 
                col.toLowerCase().includes('timepoint') ||
                col.toLowerCase().includes('time')
            );
            const expressionCol = expressionColumns.find(col => 
                col.toLowerCase() === 'expression' || 
                col.toLowerCase().includes('expression')
            );
            const patientIdCol = expressionColumns.find(col => 
                col.toLowerCase() === 'patient_id' || 
                col.toLowerCase().includes('patient')
            );
            
            console.log(`[Patient Data] Detected columns:`, {
                expressionFeatureIdCol,
                extTimepointCol,
                intTimepointCol,
                timepointCol,
                expressionCol,
                patientIdCol,
                allColumns: expressionColumns
            });

            if (!expressionFeatureIdCol || !expressionCol || !patientIdCol) {
                console.warn("⚠️ [Patient Data] Could not find required columns in human_gene_expression table. Available columns:", expressionColumns);
                return;
            }

            // Query human_gene_expression by feature_id - get ALL rows with this feature_id
            // Select BOTH ext_timepoint and int_timepoint (like in test.js where both are stored)
            const selectColumns = [expressionFeatureIdCol, expressionCol, patientIdCol];
            if (extTimepointCol) selectColumns.push(extTimepointCol);
            if (intTimepointCol) selectColumns.push(intTimepointCol);
            // Fallback to single timepointCol if neither ext nor int found
            if (!extTimepointCol && !intTimepointCol && timepointCol) {
                selectColumns.push(timepointCol);
            }
            
            console.log(`[Patient Data] Querying with:`, {
                table: 'human_gene_expression',
                featureIdCol: expressionFeatureIdCol,
                featureId: featureId,
                extTimepointCol,
                intTimepointCol,
                expressionCol,
                patientIdCol,
                selectColumns
            });
            
            const { data: expressionData, error } = await supabase
                .from('human_gene_expression')
                .select(selectColumns.join(', '))
                .eq(expressionFeatureIdCol, featureId)
                .order(extTimepointCol || intTimepointCol || timepointCol, { ascending: true })
                .limit(10000);

            console.log(`[Patient Data] Query result:`, {
                dataLength: expressionData?.length,
                error: error,
                sampleRows: expressionData?.slice(0, 3),
                allFeatureIds: expressionData?.map(r => r[expressionFeatureIdCol]).filter((v, i, a) => a.indexOf(v) === i).slice(0, 5)
            });

            if (error) {
                console.error("[Patient Data] Error loading patient data:", error);
                // Set empty object to indicate loading attempt is complete (even if failed)
                setPatientData(prev => ({
                    ...prev,
                    [featureId]: {}
                }));
            } else if (expressionData && expressionData.length > 0) {
                // Group data by patient_id - all rows with same feature_id and same patient_id represent one patient's graph
                // Store BOTH ext_timepoint and int_timepoint for each data point (like in test.js where both externalTime and internalTime are stored)
                const patients = {};
                expressionData.forEach(row => {
                    const patientId = row[patientIdCol];
                    if (!patients[patientId]) {
                        patients[patientId] = [];
                    }
                    // Parse both timepoint values (like test.js where both externalTime and internalTime are stored)
                    const extTimepoint = extTimepointCol ? (parseFloat(row[extTimepointCol]) || 0) : null;
                    const intTimepoint = intTimepointCol ? (parseFloat(row[intTimepointCol]) || 0) : null;
                    // Fallback to single timepointCol if neither ext nor int found
                    const fallbackTimepoint = (!extTimepointCol && !intTimepointCol && timepointCol) ? (parseFloat(row[timepointCol]) || 0) : null;
                    const expression = parseFloat(row[expressionCol]) || 0;
                    
                    // Store both timepoints (like test.js: externalTime, internalTime)
                    const dataPoint = {
                        expression: expression
                    };
                    if (extTimepoint !== null) {
                        dataPoint.ext_timepoint = extTimepoint;
                    }
                    if (intTimepoint !== null) {
                        dataPoint.int_timepoint = intTimepoint;
                    }
                    // Fallback: if only one timepoint column exists, store it with the appropriate key
                    if (fallbackTimepoint !== null) {
                        const timepointKey = selectedTimeType === 'external' ? 'ext_timepoint' : 'int_timepoint';
                        dataPoint[timepointKey] = fallbackTimepoint;
                    }
                    patients[patientId].push(dataPoint);
                });
                
                // Log sample data to verify timepoints differ between patients
                console.log(`[Patient Data] Sample patient data (first 2 patients):`, {
                    patientIds: Object.keys(patients).slice(0, 2),
                    patient1Data: Object.keys(patients).length > 0 ? patients[Object.keys(patients)[0]].slice(0, 3) : null,
                    patient2Data: Object.keys(patients).length > 1 ? patients[Object.keys(patients)[1]].slice(0, 3) : null
                });

                // Sort each patient's data by the appropriate timepoint based on selectedTimeType
                const timepointKey = selectedTimeType === 'external' ? 'ext_timepoint' : 'int_timepoint';
                Object.keys(patients).forEach(patientId => {
                    patients[patientId].sort((a, b) => {
                        const aTime = a[timepointKey] !== undefined ? a[timepointKey] : 
                                     (timepointKey === 'ext_timepoint' && a.int_timepoint !== undefined ? a.int_timepoint : 
                                     (timepointKey === 'int_timepoint' && a.ext_timepoint !== undefined ? a.ext_timepoint : 0));
                        const bTime = b[timepointKey] !== undefined ? b[timepointKey] : 
                                     (timepointKey === 'ext_timepoint' && b.int_timepoint !== undefined ? b.int_timepoint : 
                                     (timepointKey === 'int_timepoint' && b.ext_timepoint !== undefined ? b.ext_timepoint : 0));
                        return (aTime || 0) - (bTime || 0);
                    });
                });

                console.log(`[Patient Data] Loaded patient data for feature_id "${featureId}":`, {
                    patientCount: Object.keys(patients).length,
                    patientIds: Object.keys(patients)
                });

                // Store patient data keyed by feature_id (not uniqueKey)
                setPatientData(prev => ({
                    ...prev,
                    [featureId]: patients
                }));
            } else {
                console.log(`[Patient Data] No patient data found for feature_id "${featureId}"`);
                // Set empty object to indicate loading is complete (even if no data found)
                setPatientData(prev => ({
                    ...prev,
                    [featureId]: {}
                }));
            }
        } catch (error) {
            console.error("Error loading patient data:", error);
        }
    };

    // Load error bar data from mouse_gene_expression table (only for mouse data)
    const loadErrorBarData = async (geneName, studyName, tissueName, conditionName) => {
        console.log(`[Error Bar Data] Loading error bar data for gene: "${geneName}"`, {
            studyName,
            tissueName,
            conditionName
        });

        const uniqueKey = getGeneKey(geneName, studyName, tissueName, conditionName);

        if (!geneName || !studyName || !tissueName || !conditionName || !supabase) {
            console.warn(`⚠️ [Error Bar Data] Invalid inputs for gene "${geneName}"`);
            // Remove this gene's error bar data if inputs are invalid
            setErrorBarData(prev => {
                const updated = { ...prev };
                delete updated[uniqueKey];
                return updated;
            });
            return;
        }

        // Skip error bars for human data (human data doesn't have error bars)
        if (selectedSpecies === 'human') {
            console.log(`[Error Bar Data] Skipping error bars for human data`);
            setErrorBarData(prev => ({
                ...prev,
                [uniqueKey]: [] // Empty array indicates no error bars
            }));
            return;
        }
        
        try {
            // Step 1: First get the feature_id from mouse_gene_features table (mouse data only)
            const { data: sampleGeneFeaturesData, error: sampleGeneFeaturesError } = await supabase
                .from('mouse_gene_features')
                .select('*')
                .limit(1);
            
            if (sampleGeneFeaturesError || !sampleGeneFeaturesData || sampleGeneFeaturesData.length === 0) {
                console.warn("⚠️ [Error Bar Data] Could not access mouse_gene_features table", sampleGeneFeaturesError);
                // Set to empty array to indicate loading attempt is complete
                setErrorBarData(prev => ({
                    ...prev,
                    [uniqueKey]: []
                }));
                return;
            }

            const mouse_gene_featuresColumns = Object.keys(sampleGeneFeaturesData[0]);
            
            // Detect column names in mouse_gene_features table
            const mouse_gene_featuresConditionCol = mouse_gene_featuresColumns.find(col => 
                col.toLowerCase() === 'condition_name' || 
                col.toLowerCase().includes('condition')
            );
            const mouse_gene_featuresStudyCol = mouse_gene_featuresColumns.find(col => 
                col.toLowerCase() === 'study_name' || 
                col.toLowerCase().includes('study')
            );
            const mouse_gene_featuresTissueCol = mouse_gene_featuresColumns.find(col => 
                col.toLowerCase() === 'tissue_name' || 
                col.toLowerCase().includes('tissue')
            );
            const featureIdColInGeneFeatures = mouse_gene_featuresColumns.find(col => 
                col.toLowerCase() === 'feature_id' || 
                col.toLowerCase().includes('feature')
            );

            if (!mouse_gene_featuresConditionCol || !mouse_gene_featuresStudyCol || !mouse_gene_featuresTissueCol || !featureIdColInGeneFeatures) {
                console.warn("⚠️ [Error Bar Data] Could not find required columns in mouse_gene_features table. Available columns:", mouse_gene_featuresColumns);
                // Set to empty array to indicate loading attempt is complete
                setErrorBarData(prev => ({
                    ...prev,
                    [uniqueKey]: []
                }));
                return;
            }

            // Query mouse_gene_features to get the feature_id - limit to 1 to get only the first matching row (handles duplicates)
            const { data: mouse_gene_featuresDataArray, error: mouse_gene_featuresError } = await supabase
                .from('mouse_gene_features')
                .select(featureIdColInGeneFeatures)
                .eq('gene_name', geneName)
                .eq(mouse_gene_featuresStudyCol, studyName)
                .eq(mouse_gene_featuresTissueCol, tissueName)
                .eq(mouse_gene_featuresConditionCol, conditionName)
                .limit(1);
            
            // Get the first row if multiple exist
            const mouse_gene_featuresData = mouse_gene_featuresDataArray && mouse_gene_featuresDataArray.length > 0 
                ? mouse_gene_featuresDataArray[0] 
                : null;

            if (mouse_gene_featuresError || !mouse_gene_featuresData) {
                console.error("[Error Bar Data] Could not find feature_id in mouse_gene_features table:", mouse_gene_featuresError);
                // Set to empty array to indicate loading attempt is complete
                setErrorBarData(prev => ({
                    ...prev,
                    [uniqueKey]: []
                }));
                return;
            }

            const featureId = mouse_gene_featuresData[featureIdColInGeneFeatures];
            console.log(`[Error Bar Data] Found feature_id: "${featureId}" for gene "${geneName}"`);

            // Step 2: Now query mouse_gene_expression table using the feature_id
            // Get sample data to detect column names in mouse_gene_expression
            const { data: sampleData, error: sampleError } = await supabase
                .from('mouse_gene_expression')
                .select('*')
                .limit(1);
            
            if (sampleError || !sampleData || sampleData.length === 0) {
                console.warn("⚠️ [Error Bar Data] Could not access mouse_gene_expression table or table is empty", sampleError);
                // Set to empty array to indicate loading attempt is complete
                setErrorBarData(prev => ({
                    ...prev,
                    [uniqueKey]: []
                }));
                return;
            }

            const columns = Object.keys(sampleData[0]);
            console.log(`[Error Bar Data] Available columns in mouse_gene_expression table:`, columns);
            
            // Detect column names in mouse_gene_expression table
            const featureIdCol = columns.find(col => 
                col.toLowerCase() === 'feature_id' || 
                col.toLowerCase().includes('feature')
            );
            const timepointCol = columns.find(col => 
                col.toLowerCase() === 'zt_timepoint' || 
                col.toLowerCase().includes('timepoint') ||
                col.toLowerCase().includes('time')
            );
            const meanCol = columns.find(col => 
                col.toLowerCase() === 'mean_expression' || 
                col.toLowerCase().includes('mean')
            );
            const errorCol = columns.find(col => 
                col.toLowerCase() === 'st_error' || 
                col.toLowerCase().includes('error') ||
                col.toLowerCase().includes('st_error')
            );

            if (!featureIdCol || !timepointCol || !meanCol || !errorCol) {
                console.warn("⚠️ [Error Bar Data] Could not find required columns in mouse_gene_expression table. Available columns:", columns);
                // Set to empty array to indicate loading attempt is complete
                setErrorBarData(prev => ({
                    ...prev,
                    [uniqueKey]: []
                }));
                return;
            }

            // Build query - filter by feature_id (from mouse_gene_features table) and ensure we get ALL rows
            console.log(`[Error Bar Data] Query filter: ${featureIdCol} = "${featureId}"`);

            // Order by timepoint and remove any implicit limits - fetch ALL matching rows
            const { data: expressionData, error, count } = await supabase
                .from('mouse_gene_expression')
                .select(`${featureIdCol}, ${timepointCol}, ${meanCol}, ${errorCol}`, { count: 'exact' })
                .eq(featureIdCol, featureId)
                .order(timepointCol, { ascending: true })
                .limit(10000); // Explicitly set a high limit to get all timepoints

            console.log(`📊 [Error Bar Data] Query result for "${geneName}":`, {
                dataCount: expressionData?.length || 0,
                expectedCount: count || 'unknown',
                error: error || null,
                rawData: expressionData,
                allTimepoints: expressionData?.map(row => row[timepointCol]) || []
            });

            if (error) {
                console.error("[Error Bar Data] Error loading error bar data:", error);
                // Set to empty array to indicate loading attempt is complete
                setErrorBarData(prev => ({
                    ...prev,
                    [uniqueKey]: []
                }));
            } else if (expressionData && expressionData.length > 0) {
                // Transform data to array of {ZT_timepoint, mean_expression, st_error}
                const errorBars = expressionData.map(row => ({
                    ZT_timepoint: parseFloat(row[timepointCol]) || 0,
                    mean_expression: parseFloat(row[meanCol]) || 0,
                    st_error: parseFloat(row[errorCol]) || 0
                })).sort((a, b) => a.ZT_timepoint - b.ZT_timepoint);

                console.log(`[Error Bar Data] Transformed error bar data for "${geneName}":`, errorBars);
                console.log(`[Error Bar Data] Total data points: ${errorBars.length}`);

                // Store error bar data with unique key (gene + study + tissue + condition)
                setErrorBarData(prev => {
                    const updated = {
                        ...prev,
                        [uniqueKey]: errorBars
                    };
                    console.log(`💾 [Error Bar Data] Updated errorBarData state:`, updated);
                    return updated;
                });
        } else {
                console.warn(`⚠️ [Error Bar Data] No data found for gene "${geneName}"`);
                // No data found, set to empty array to indicate loading is complete
                setErrorBarData(prev => ({
                    ...prev,
                    [uniqueKey]: []
                }));
            }
        } catch (error) {
            console.error("Error loading error bar data:", error);
            // Set to empty array to indicate loading attempt is complete (even if failed)
            setErrorBarData(prev => ({
                ...prev,
                [uniqueKey]: []
            }));
        }
    };

    // Load gene features for all selected genes (each with its own study/tissue/condition context)
    useEffect(() => {
        if (selectedGenes.length > 0) {
            // Create set of unique keys for currently selected genes
            const selectedKeys = new Set(selectedGenes.map(sg => getGeneKey(sg.gene, sg.study, sg.tissue, sg.condition)));
            
            // Remove params for genes that are no longer selected
            setSineParams(prev => {
                const updated = { ...prev };
                Object.keys(updated).forEach(key => {
                    if (!selectedKeys.has(key)) {
                        delete updated[key];
                    }
                });
                return updated;
            });
            
            // Remove error bar data for genes that are no longer selected
            setErrorBarData(prev => {
                const updated = { ...prev };
                Object.keys(updated).forEach(key => {
                    if (!selectedKeys.has(key)) {
                        delete updated[key];
                    }
                });
                return updated;
            });
            
            // Remove color assignments for genes that are no longer selected
            setGeneColorMap(prev => {
                const updated = { ...prev };
                Object.keys(updated).forEach(key => {
                    if (!selectedKeys.has(key)) {
                        delete updated[key];
                    }
                });
                return updated;
            });
            
            // Load features and error bar data first
            // Then load patient data (human) after feature_id is available from gene features
            Promise.all([
                ...selectedGenes.map(({ gene, study, tissue, condition }) => 
                    loadGeneFeatures(gene, study, tissue, condition)
                ),
                ...selectedGenes.map(({ gene, study, tissue, condition }) => 
                    loadErrorBarData(gene, study, tissue, condition)
                )
            ]).catch(error => {
                console.error("Error loading gene data:", error);
            });
        } else {
            setSineParams({});
            setErrorBarData({});
            setPatientData({});
            setGeneColorMap({}); // Clear color assignments when no genes are selected
            drawGraph([]);
        }
    }, [selectedGenes, selectedTimeType]);

    useEffect(() => {
        // Only draw graph when all data for all selected genes is loaded
        if (selectedGenes.length === 0) {
            drawGraph([]);
            drawNormalizedGraph([]);
            return;
        }
        
        // Check if all selected genes have required data loaded
        // For human data, need sineParams and patientData (even if empty)
        // For mouse data, need both sineParams and errorBarData
        const allDataLoaded = selectedGenes.every(selectedGene => {
            const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
            // Check if sineParams exist (required for drawing)
            const hasSineParams = sineParams[uniqueKey] !== undefined;
            
            if (selectedSpecies === 'human') {
                // Human data needs sineParams and patientData to be loaded
                // Get feature_id from sineParams to check patientData
                const params = sineParams[uniqueKey];
                const featureId = params?.feature_id;
                
                // Patient data is loaded if featureId exists and patientData[featureId] is defined
                // (even if it's an empty object, that means loading completed)
                const hasPatientData = featureId ? patientData[featureId] !== undefined : false;
                
                return hasSineParams && hasPatientData;
            } else {
                // Mouse data needs both sineParams and errorBarData
                const hasErrorBarData = errorBarData[uniqueKey] !== undefined;
                return hasSineParams && hasErrorBarData;
            }
        });
        
        // Only draw if all data is loaded
        if (allDataLoaded) {
            drawGraph(selectedGenes);
            drawNormalizedGraph(selectedGenes);
        }
    }, [selectedGenes, sineParams, errorBarData, patientData, showSineCurve, showPatientGraphs, selectedSpecies, selectedTimeType]);

    useEffect(() => {
        drawGraph([]);  // ✅ Leeres Diagramm beim Laden der Seite zeichnen
        drawNormalizedGraph([]);  // ✅ Leeres normalisiertes Diagramm beim Laden der Seite zeichnen
    }, []);

    // Redraw graphs on window resize (with debounce to prevent excessive redraws)
    useEffect(() => {
        let resizeTimeout;
        const handleResize = () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(() => {
                // Redraw graphs with current selected genes
                if (selectedGenes.length > 0) {
                    // Check if data is loaded before redrawing
                    // For human data, need sineParams and patientData (even if empty)
                    // For mouse data, need both sineParams and errorBarData
                    const allDataLoaded = selectedGenes.every(selectedGene => {
                        const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                        const hasSineParams = sineParams[uniqueKey] !== undefined;
                        
                        if (selectedSpecies === 'human') {
                            // Get feature_id from sineParams to check patientData
                            const params = sineParams[uniqueKey];
                            const featureId = params?.feature_id;
                            const hasPatientData = featureId ? patientData[featureId] !== undefined : false;
                            return hasSineParams && hasPatientData;
                        } else {
                            return hasSineParams && errorBarData[uniqueKey] !== undefined;
                        }
                    });
                    
                    if (allDataLoaded) {
                        drawGraph(selectedGenes);
                        drawNormalizedGraph(selectedGenes);
                    }
                } else {
                    drawGraph([]);
                    drawNormalizedGraph([]);
                }
            }, 150); // Debounce: wait 150ms after resize stops
        };

        window.addEventListener('resize', handleResize);
        
        return () => {
            clearTimeout(resizeTimeout);
            window.removeEventListener('resize', handleResize);
        };
    }, [selectedGenes, sineParams, errorBarData, patientData, selectedSpecies, selectedTimeType]);


    // Function to open pop-up with content
    const openPopUp = (type, title, content) => {
        setActivePopUp({ type, title, content });
    };

    // Function to close pop-up
    const closePopUp = () => {
        setActivePopUp(null);
    };

    // Function to open the default "How to use" pop-up
    const openHowToUsePopUp = () => {
        openPopUp('how-to-use', 'How to use', (
            <div className="pop-up-content">
                <div className="headline-wrapper">
                    <h2>How to use</h2>
                    <p>Search for and select a gene to view its expression data and rhythmicity parameters.</p>
                </div>
                <div className="headline-wrapper">
                    <h2>Method</h2>
                    <p>Rhythmicity of genes was analysed using the R Package MetaCycle <a href="https://academic.oup.com/bioinformatics/article/32/21/3351/2415176" target="_blank">(Wu et al, 2016)</a> which implements the Lomb-Scargle periodogram method for detecting periodic signals in irregularly sampled time series data. Log-normalized expression data from each participant was individually processed through MetaCycle's LS algorithm with the period fixed to 24 hours for each gene. The resulting parameter estimates for relative Amplitude, MESOR and peak phase were then averaged across all participants to generate consensus rhythmicity metrics. These are used to plot the mean cosine curve per gene and are displayed below the figure.</p>
                </div>
                <div className="headline-wrapper">
                    <h2>rAmplitude / MESOR / Peak Phase</h2>
                    <p>Relative Amplitude: The difference between peak and trough expression divided by the mean expression level, representing the strength of oscillation.</p>
                    <p>Mesor: The Midline Estimating Statistic of Rhythm, which represents the average expression level around which the gene expression oscillates.</p>
                    <p>Peak Phase: The time at which the gene expression reaches its maximum expression within the circadian cycle.</p>
                </div>
            </div>
        ));
    };

    // Function to load all studies for the pop-up (all studies, not filtered by species)
    const loadAllStudiesForPopUp = async () => {
        if (!supabase) {
            setAllStudiesForPopUp([]);
            return;
        }

        try {
            const { data: studiesData, error } = await supabase
                .from('studies')
                .select('descriptive_name, description, study_link, publication_link')
                .order('descriptive_name', { ascending: true });

            if (error) {
                console.error("Error loading studies for pop-up:", error);
                setAllStudiesForPopUp([]);
                return;
            }

            if (studiesData && studiesData.length > 0) {
                const studies = studiesData.map(row => ({
                    displayName: row.descriptive_name || 'Unnamed Study',
                    description: row.description || null,
                    link: row.study_link || null, // Use study_link column directly (contains full URL)
                    publicationLink: row.publication_link || null // Use publication_link column
                }));
                setAllStudiesForPopUp(studies);
            } else {
                setAllStudiesForPopUp([]);
            }
        } catch (error) {
            console.error("Error loading studies for pop-up:", error);
            setAllStudiesForPopUp([]);
        }
    };

    // Load all studies on component mount (when supabase is available)
    useEffect(() => {
        if (supabase) {
            loadAllStudiesForPopUp();
        }
    }, [supabase]); // Load when supabase is available

    // Function to open the "All Studies" pop-up
    const openAllStudiesPopUp = () => {
        // Reset search term when opening popup
        setStudyPopUpSearchTerm("");
        openPopUp('all-studies', 'Available Studies', null);
    };

    useEffect(() => {
        // Event-Listener for pop-up close (Escape key)
        const handleEscape = (event) => {
            if (event.key === "Escape" && activePopUp) {
                closePopUp();
            }
        };

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("keydown", handleEscape);
        };
    }, [activePopUp]);

    // Funktion zum Herunterladen der SVG-Datei
    const downloadSVG = () => {
        const svgElement = svgRef.current;
        if (!svgElement) return;
    
        //SVG klonen
        const clonedSVG = svgElement.cloneNode(true);

         // Titel-Text im geklonten SVG sichtbar machen
        const titleText = clonedSVG.querySelector(".graph-title");
        if (titleText) {
            titleText.style.display = "block";
        }
    
        const styleElement = document.createElementNS("http://www.w3.org/2000/svg", "style");
        clonedSVG.insertBefore(styleElement, clonedSVG.firstChild);
    
        //SVG-String generieren
        const serializer = new XMLSerializer();
        let source = serializer.serializeToString(clonedSVG);
    
        //Namespace hinzufügen
        if (!source.match(/^<svg[^>]+xmlns="http:\/\/www.w3.org\/2000\/svg"/)) {
            source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
        }
    
        //XML-Deklaration hinzufügen
        source = '<?xml version="1.0" standalone="no"?>\r\n' + source;
    
        //Datei als Blob herunterladen
        const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
    
        const link = document.createElement("a");
        link.href = url;
        const geneNames = selectedGenes.length > 0 ? selectedGenes.map(sg => sg.gene).join("_") : "graph";
        link.download = `${geneNames}_graph.svg`;
        link.click();
    
        URL.revokeObjectURL(url);
    };
    

    // Graph mit D3.js zeichnen
    function drawGraph(selectedGenesParam) {
        // Normalize input: handle both old format (array of strings) and new format (array of objects)
        let normalizedGenes = [];
        if (Array.isArray(selectedGenesParam)) {
            if (selectedGenesParam.length > 0) {
                // Check if first element is a string (old format) or object (new format)
                if (typeof selectedGenesParam[0] === 'string') {
                    // Old format: array of gene names - convert to objects using current selectedGenes context
                    normalizedGenes = selectedGenesParam.map(geneName => {
                        // Try to find matching context from current selectedGenes state
                        const match = selectedGenes.find(sg => sg.gene === geneName);
                        if (match) {
                            return match;
                        }
                        // Fallback: use current selections if available
                        return {
                            gene: geneName,
                            study: selectedStudy || '',
                            tissue: selectedTissue || '',
                            condition: selectedCondition || ''
                        };
                    });
                } else {
                    // New format: array of objects
                    normalizedGenes = selectedGenesParam;
                }
            }
        }

        const screenWidth = document.documentElement.clientWidth;

        const root = document.documentElement;
        const mainAccent = getComputedStyle(root).getPropertyValue('--main-accent').trim();
        const mainAccentFade = getComputedStyle(root).getPropertyValue('--main-accent-fade').trim();
        const lineFade = getComputedStyle(root).getPropertyValue('--fade-20').trim();
        const textFade = getComputedStyle(root).getPropertyValue('--fade-40').trim();
        const mainCard = getComputedStyle(root).getPropertyValue('--main-card').trim();

        const container = svgRef.current.parentElement;
        const width = container.clientWidth;
        const height = container.clientHeight;
        let marginUnit = screenWidth/100 * 0.25;

        if (screenWidth < 491) {
            marginUnit = screenWidth/100 * 0.75;
        }

        const svg = d3.select(svgRef.current)
            .attr("width", width)
            .attr("viewBox", `0 0 ${width} ${height}`)
            .attr("preserveAspectRatio", "xMidYMid meet")
            .style("color", lineFade);
    
        svg.selectAll("*").remove();

        // Calculate x-scale based on ZT_timepoint data from all selected genes (or int_timepoint for human patient data)
        let xMin = 6;
        let xMax = 52;
        const allXValues = [];
        
        // Collect all timepoint values from error bar data (mouse) and patient data (human)
        if (normalizedGenes.length > 0) {
            normalizedGenes.forEach(selectedGene => {
                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                // Collect from error bar data (mouse)
                if (errorBarData[uniqueKey] && errorBarData[uniqueKey].length > 0) {
                    errorBarData[uniqueKey].forEach(point => {
                        allXValues.push(point.ZT_timepoint);
                    });
                }
                // Collect from patient data (human) - use feature_id from sineParams to look up patient data
                // Collect BOTH ext_timepoint and int_timepoint to calculate scale based on all timepoints
                const params = sineParams[uniqueKey];
                const featureId = params?.feature_id;
                if (featureId && patientData[featureId] && Object.keys(patientData[featureId]).length > 0) {
                    Object.values(patientData[featureId]).forEach(patientPoints => {
                        patientPoints.forEach(point => {
                            // Add both external and internal timepoints to scale calculation
                            if (point.ext_timepoint !== undefined) {
                                allXValues.push(point.ext_timepoint);
                            }
                            if (point.int_timepoint !== undefined) {
                                allXValues.push(point.int_timepoint);
                            }
                        });
                    });
                }
            });
            
            if (allXValues.length > 0) {
                xMin = d3.min(allXValues) - 2; // Subtract 2 from minimum
                xMax = d3.max(allXValues) + 2; // Add 2 to maximum
            }
        }

        // Calculate y-scale based on all sine curve parameters and error bar data
        let yMin = 5;
        let yMax = 10;
        const allYValues = [];
        let calculatedYTickStep = 1; // Default tick step, will be calculated from data
        
        if (normalizedGenes.length > 0) {
            // Add sine curve values if enabled - use the dynamic x domain
            if (showSineCurve) {
                normalizedGenes.forEach(selectedGene => {
                    const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                    if (sineParams[uniqueKey]) {
                        const { amplitude, phase, base } = sineParams[uniqueKey];
                        const period = 24;
                        // Calculate phase_radians: (phase / period) * 2 * pi
                        const phase_radians = (phase / period) * 2 * Math.PI;
                        // Calculate min/max of sine curve over the dynamic time domain
                        // Formula: MESOR + amplitude * sin(2 * pi * time_points / period + phase_radians)
                        const sineValues = d3.range(xMin, xMax, 0.1).map(t => 
                            base + amplitude * Math.sin(2 * Math.PI * t / period + phase_radians)
                        );
                        allYValues.push(...sineValues);
                    }
                });
            }
            
            // Add error bar data (mean_expression ± st_error) for mouse data
            normalizedGenes.forEach(selectedGene => {
                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                if (errorBarData[uniqueKey] && errorBarData[uniqueKey].length > 0) {
                    errorBarData[uniqueKey].forEach(point => {
                        allYValues.push(point.mean_expression - point.st_error);
                        allYValues.push(point.mean_expression + point.st_error);
                        allYValues.push(point.mean_expression);
                    });
                }
            });

            // Add patient data (expression values) for human data
            normalizedGenes.forEach(selectedGene => {
                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                const params = sineParams[uniqueKey];
                const featureId = params?.feature_id;
                if (featureId && patientData[featureId] && Object.keys(patientData[featureId]).length > 0) {
                    Object.values(patientData[featureId]).forEach(patientPoints => {
                        patientPoints.forEach(point => {
                            allYValues.push(point.expression);
                        });
                    });
                }
            });
            
            if (allYValues.length > 0) {
                // First, get the raw min/max without padding
                const rawYMin = d3.min(allYValues);
                const rawYMax = d3.max(allYValues);
                const rawYRange = rawYMax - rawYMin;
                
                // Determine appropriate tick step based on the raw range (before padding)
                if (rawYRange <= 1) {
                    calculatedYTickStep = 0.1; // For very small ranges (0-1)
                } else if (rawYRange <= 5) {
                    calculatedYTickStep = 0.5; // For small ranges (1-5)
                } else if (rawYRange <= 20) {
                    calculatedYTickStep = 1; // For medium-small ranges (5-20)
                } else if (rawYRange <= 50) {
                    calculatedYTickStep = 5; // For medium ranges (20-50)
                } else if (rawYRange <= 100) {
                    calculatedYTickStep = 10; // For medium-large ranges (50-100)
                } else if (rawYRange <= 500) {
                    calculatedYTickStep = 50; // For large ranges (100-500)
                } else if (rawYRange <= 1000) {
                    calculatedYTickStep = 100; // For very large ranges (500-1000)
                } else if (rawYRange <= 5000) {
                    calculatedYTickStep = 500; // For extremely large ranges (1000-5000)
                } else {
                    calculatedYTickStep = 1000; // For huge ranges (5000+)
                }
                
                // Add adaptive padding based on yTickStep (1.5 times the tick step for safety margin)
                const padding = calculatedYTickStep * 1.5;
                yMin = rawYMin - padding;
                yMax = rawYMax + padding;
            }
        }

        const xScale = d3.scaleLinear()
            .domain([xMin, xMax])
            .range([marginUnit * 10, width - marginUnit * 10]);

        const yScale = d3.scaleLinear()
            .domain([yMin, yMax])
            .range([height - marginUnit * 7, marginUnit * 2]);

        // Calculate adaptive y-axis ticks based on data range (use the calculated tick step)
        const yRange = yMax - yMin;
        let yTickStep;
        let yTicks = [];
        
        // Use the tick step we calculated earlier, or recalculate if no data
        if (allYValues.length > 0) {
            yTickStep = calculatedYTickStep;
        } else {
            // Determine appropriate tick step based on the range (fallback for default range)
            if (yRange <= 1) {
                yTickStep = 0.1;
            } else if (yRange <= 5) {
                yTickStep = 0.5;
            } else if (yRange <= 20) {
                yTickStep = 1;
            } else if (yRange <= 50) {
                yTickStep = 5;
            } else if (yRange <= 100) {
                yTickStep = 10;
            } else if (yRange <= 500) {
                yTickStep = 50;
            } else if (yRange <= 1000) {
                yTickStep = 100;
            } else if (yRange <= 5000) {
                yTickStep = 500;
            } else {
                yTickStep = 1000;
            }
        }
        
        // Generate tick values
        const startTick = Math.ceil(yMin / yTickStep) * yTickStep;
        for (let tick = startTick; tick <= yMax; tick += yTickStep) {
            yTicks.push(tick);
        }
        
        // Limit to maximum 10 ticks for readability
        if (yTicks.length > 10) {
            // Use every nth tick to reduce to ~10 ticks
            const step = Math.ceil(yTicks.length / 10);
            yTicks = yTicks.filter((_, index) => index % step === 0 || index === yTicks.length - 1);
        }

        // Gridlines: X-Achse - generate ticks based on dynamic domain
        // Generate ticks every 6 hours within the domain
        const xTickStep = 6;
        const xTicks = [];
        for (let tick = Math.ceil(xMin / xTickStep) * xTickStep; tick <= xMax; tick += xTickStep) {
            xTicks.push(tick);
        }
        const makeXGridlines = () => d3.axisBottom(xScale)
            .tickValues(xTicks);

        // Gridlines: Y-Achse - use adaptive ticks
        const makeYGridlines = () => d3.axisLeft(yScale)
            .tickValues(yTicks);
    
        svg.append("g")
            .attr("transform", `translate(0, ${height - marginUnit * 7})`)
            .attr("class", "axis is-x")
            .call(d3.axisBottom(xScale)
                .tickValues(xTicks)
                .tickFormat(d => `${d}`)
                .tickSize(0))
            .selectAll("text")
            .attr("dy", null)
            .attr("y", 0)
            .style("color", textFade)
            .style("text-anchor", "start")
            .style("dominant-baseline", "hanging")
            .style("font-size", marginUnit * 3)
            .attr("transform", `translate(${marginUnit * 3}, ${marginUnit * 3})`);

        // Format function for y-axis labels - handles large numbers better
        const formatYAxisLabel = (d) => {
            if (Math.abs(d) >= 100) {
                // For numbers >= 100, show as integers only (no decimals)
                return Math.round(d).toLocaleString('en-US');
            } else if (Math.abs(d) >= 1) {
                // For numbers between 1 and 100, show up to 1 decimal place
                return d.toFixed(1);
            } else {
                // For numbers < 1, show up to 2 decimal places
                return d.toFixed(2);
            }
        };

        svg.append("g")
            .attr("transform", `translate(${marginUnit * 10}, 0)`)
            .attr("class", "axis is-y")
            .call(d3.axisLeft(yScale)
                .tickValues(yTicks)
                .tickFormat(formatYAxisLabel)
                .tickSize(0))
            .selectAll("text")
            .attr("dy", null)
            .attr("x", 0)
            .style("color", textFade)
            .style("text-anchor", "end")
            .style("dominant-baseline", "central")
            .style("font-size", marginUnit * 3)
            .attr("transform", `translate(${marginUnit * -3}, 0)`);

        // X-Gridlines
        svg.append("g")
            .attr("class", "grid x-grid")
            .attr("transform", `translate(0, ${height + marginUnit * 2})`)
            .attr("stroke-dasharray", "4,4")
            .call(makeXGridlines()
                .tickSize(-height)
                .tickFormat(""))
            .selectAll(".domain")
            .style("display", "none");

        svg.selectAll(".grid.x-grid .tick line")
            .style("display", (d, i) => i === 0 ? "none" : "block");

        // Y-Gridlines
        svg.append("g")
            .attr("class", "grid y-grid")
            .attr("transform", `translate(${marginUnit * 10}, 0)`)
            .call(makeYGridlines()
                .tickSize(-width + marginUnit * 20)
                .tickFormat(""))
            .selectAll(".domain")
            .style("display", "none");
        

        // Patient data lines (soft background) for human data - drawn before sine curves
        // Use feature_id to look up patient data (not uniqueKey)
        // Only draw if showPatientGraphs is true
        if (normalizedGenes.length > 0 && showPatientGraphs) {
            normalizedGenes.forEach((selectedGene) => {
                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                
                // Get feature_id from sineParams (stored when loading gene features)
                const params = sineParams[uniqueKey];
                const featureId = params?.feature_id;
                
                if (featureId && patientData[featureId] && Object.keys(patientData[featureId]).length > 0) {
                    const colorIndex = getGeneColor(uniqueKey);
                    const color = geneColors[colorIndex];
                    
                    console.log(`[Draw Graph] Drawing patient lines for ${selectedGene.gene}, feature_id: ${featureId}`, {
                        patientCount: Object.keys(patientData[featureId]).length,
                        patientIds: Object.keys(patientData[featureId])
                    });
                    
                    // Draw each patient's data points and connecting line
                    // All rows with same feature_id and same patient_id represent one patient's graph
                    Object.entries(patientData[featureId]).forEach(([patientId, patientPoints]) => {
                        if (patientPoints && patientPoints.length > 0) {
                            // Sort points by timepoint - use correct timepoint column based on time type
                            const timepointKey = selectedTimeType === 'external' ? 'ext_timepoint' : 'int_timepoint';
                            const sortedPoints = patientPoints
                                .map(point => {
                                    // Use the correct timepoint column based on time type
                                    const x = point[timepointKey] !== undefined ? point[timepointKey] : 
                                             (point.int_timepoint !== undefined ? point.int_timepoint : 
                                             (point.ext_timepoint !== undefined ? point.ext_timepoint : 0));
                                    const y = point.expression !== undefined ? point.expression : 0;
                                    return { x, y };
                                })
                                .sort((a, b) => a.x - b.x);
                            
                            // Log first patient's data to verify timepoints differ
                            if (patientId === Object.keys(patientData[featureId])[0]) {
                                console.log(`[Draw Graph] First patient (${patientId}) data points:`, sortedPoints.slice(0, 5));
                            }
                            
                            // Draw dashed connecting line
                            const patientLine = d3.line()
                                .x(d => xScale(d.x))
                                .y(d => yScale(d.y));
            
                    svg.append("path")
                                .datum(sortedPoints)
                        .attr("fill", "none")
                                .attr("stroke", color)
                                .attr("stroke-width", 1) // Thinner line
                                .attr("stroke-dasharray", "3,3") // Dashed line
                                .attr("opacity", 0.5) // 50% opacity
                                .attr("d", patientLine)
                                .attr("class", `patient-line patient-line-${selectedGene.gene.replace(/\s+/g, '-')} patient-${patientId}`);
                            
                            // Draw dots at each data point
                            sortedPoints.forEach(point => {
                                svg.append("circle")
                                    .attr("cx", xScale(point.x))
                                    .attr("cy", yScale(point.y))
                                    .attr("r", 2.5) // Small dot radius
                                    .attr("fill", color)
                                    .attr("stroke", "#fff") // White outline
                                    .attr("stroke-width", 1) // Outline width
                                    .attr("opacity", 0.5) // 50% opacity
                                    .attr("class", `patient-dot patient-dot-${selectedGene.gene.replace(/\s+/g, '-')} patient-${patientId}`);
                            });
                        }
                    });
                } else {
                    console.log(`[Draw Graph] No patient data for ${selectedGene.gene}`, {
                        uniqueKey,
                        featureId,
                        hasFeatureId: !!featureId,
                        hasPatientData: featureId ? !!patientData[featureId] : false
                    });
                }
            });
        }

        // Sinuskurven für alle ausgewählten Gene berechnen und hinzufügen
        if (normalizedGenes.length > 0 && showSineCurve) {
            normalizedGenes.forEach((selectedGene) => {
                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                if (sineParams[uniqueKey]) {
                    const { amplitude, phase, base, pvalue } = sineParams[uniqueKey];
                    const colorIndex = getGeneColor(uniqueKey);
                    const color = geneColors[colorIndex];
                    const period = 24;
                    
                    // Use dynamic x domain for sine curve
                    // For human data: use cosine formula from test.js
                    // For mouse data: use sine formula
                    const sineData = d3.range(xMin, xMax, 0.1).map(t => {
                        let y;
                        if (selectedSpecies === 'human') {
                            // Formula from test.js: amplitude * cos((2 * pi / 24) * (t - phase)) + base
                            y = amplitude * Math.cos((2 * Math.PI / period) * (t - phase)) + base;
                        } else {
                            // Original formula for mouse data: base + amplitude * sin(2 * pi * t / period + phase_radians)
                            const phase_radians = (phase / period) * 2 * Math.PI;
                            y = base + amplitude * Math.sin(2 * Math.PI * t / period + phase_radians);
                        }
                        return { x: t, y };
                    }).sort((a, b) => a.x - b.x);
        
            const sineLine = d3.line()
                .x(d => xScale(d.x))
                .y(d => yScale(d.y))
                .curve(d3.curveNatural);
        
            // Sinuskurve zeichnen
                    const path = svg.append("path")
                .datum(sineData)
                .attr("fill", "none")
                        .attr("stroke", color)
                .attr("stroke-width", 3)
                        .attr("d", sineLine)
                        .attr("class", `gene-curve gene-${selectedGene.gene.replace(/\s+/g, '-')}`);
                    
                    // Make line dashed if p-value > 0.05
                    if (pvalue !== undefined && pvalue > 0.05) {
                        path.attr("stroke-dasharray", "5,5");
                    }
                }
            });
        }
        
        // Error bars and dots for all selected genes
        if (normalizedGenes.length > 0) {
            normalizedGenes.forEach((selectedGene) => {
                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                
                if (errorBarData[uniqueKey] && errorBarData[uniqueKey].length > 0) {
                    const colorIndex = getGeneColor(uniqueKey);
                    const color = geneColors[colorIndex];
                    const errorBars = errorBarData[uniqueKey];

                    // Draw error bars (vertical lines)
                    errorBars.forEach(point => {
                        const x = xScale(point.ZT_timepoint);
                        const yMean = yScale(point.mean_expression);
                        const yTop = yScale(point.mean_expression + point.st_error);
                        const yBottom = yScale(point.mean_expression - point.st_error);

                        // Vertical line for error bar
                        svg.append("line")
                            .attr("x1", x)
                            .attr("x2", x)
                            .attr("y1", yTop)
                            .attr("y2", yBottom)
                            .attr("stroke", color)
                            .attr("stroke-width", 2)
                            .attr("class", `error-bar error-bar-${selectedGene.gene.replace(/\s+/g, '-')}`);

                        // Horizontal caps at top and bottom of error bar
                        const capWidth = 4;
                        svg.append("line")
                            .attr("x1", x - capWidth)
                            .attr("x2", x + capWidth)
                            .attr("y1", yTop)
                            .attr("y2", yTop)
                            .attr("stroke", color)
                            .attr("stroke-width", 2)
                            .attr("class", `error-bar-cap error-bar-cap-${selectedGene.gene.replace(/\s+/g, '-')}`);

                        svg.append("line")
                            .attr("x1", x - capWidth)
                            .attr("x2", x + capWidth)
                            .attr("y1", yBottom)
                            .attr("y2", yBottom)
                            .attr("stroke", color)
                            .attr("stroke-width", 2)
                            .attr("class", `error-bar-cap error-bar-cap-${selectedGene.gene.replace(/\s+/g, '-')}`);

                        // Dot at mean expression
                        svg.append("circle")
                            .attr("cx", x)
                            .attr("cy", yMean)
                            .attr("r", 4)
                            .attr("fill", color)
                        .attr("stroke", mainCard)
                        .attr("stroke-width", 1)
                            .attr("class", `error-bar-dot error-bar-dot-${selectedGene.gene.replace(/\s+/g, '-')}`);
                    });
                }
            });
        }

        // X-Achsen-Beschriftung
        svg.append("text")
            .attr("class", "axis-label x-axis-label")
            .attr("text-anchor", "end")
            .style("dominant-baseline", "hanging")
            .attr("x", width - (marginUnit * 10))
            .attr("y", height - (marginUnit * 7))
            .attr("transform", `translate(0, ${marginUnit * 2.8})`)
            .style("font-family", "Diatype, sans-serif")
            .style("font-size", marginUnit * 3)
            .style("fill", textFade)
            .text("time (h)");

        // Y-Achsen-Beschriftung
        svg.append("text")
            .attr("class", "axis-label y-axis-label")
            .attr("text-anchor", "start")
            .style("dominant-baseline", "hanging")
            .attr("text-size", marginUnit)
            .attr("x", marginUnit * 13)
            .attr("y", marginUnit * 3.5)
            .style("font-family", "Diatype, sans-serif")
            .style("font-size", marginUnit * 3)
            .style("fill", textFade)
            .text("gene expression (log2)");

        // Title with all gene names
        if (normalizedGenes.length > 0) {
        svg.append("text")
            .attr("class", "graph-title")
            .attr("x", width - (marginUnit * 10))
            .attr("y", marginUnit * 3.5)
            .attr("text-anchor", "end")
            .style("dominant-baseline", "hanging")
            .style("font-family", "Diatype, sans-serif")
            .style("font-size", marginUnit * 3)
            .style("fill", textFade)
                .text(normalizedGenes.map(sg => sg.gene).join(", "))
            .style("display", "none"); // Standardmäßig unsichtbar
        }
    }

    // Normalized Graph mit D3.js zeichnen
    function drawNormalizedGraph(selectedGenesParam) {
        // Normalize input: handle both old format (array of strings) and new format (array of objects)
        let normalizedGenes = [];
        if (Array.isArray(selectedGenesParam)) {
            if (selectedGenesParam.length > 0) {
                // Check if first element is a string (old format) or object (new format)
                if (typeof selectedGenesParam[0] === 'string') {
                    // Old format: array of gene names - convert to objects using current selectedGenes context
                    normalizedGenes = selectedGenesParam.map(geneName => {
                        // Try to find matching context from current selectedGenes state
                        const match = selectedGenes.find(sg => sg.gene === geneName);
                        if (match) {
                            return match;
                        }
                        // Fallback: use current selections if available
                        return {
                            gene: geneName,
                            study: selectedStudy || '',
                            tissue: selectedTissue || '',
                            condition: selectedCondition || ''
                        };
                    });
                } else {
                    // New format: array of objects
                    normalizedGenes = selectedGenesParam;
                }
            }
        }

        const screenWidth = document.documentElement.clientWidth;

        const root = document.documentElement;
        const mainAccent = getComputedStyle(root).getPropertyValue('--main-accent').trim();
        const mainAccentFade = getComputedStyle(root).getPropertyValue('--main-accent-fade').trim();
        const lineFade = getComputedStyle(root).getPropertyValue('--fade-20').trim();
        const textFade = getComputedStyle(root).getPropertyValue('--fade-40').trim();
        const mainCard = getComputedStyle(root).getPropertyValue('--main-card').trim();

        const container = normalizedSvgRef.current?.parentElement;
        if (!container) return;
        
        const width = container.clientWidth;
        const height = container.clientHeight;
        let marginUnit = screenWidth/100 * 0.25;

        if (screenWidth < 491) {
            marginUnit = screenWidth/100 * 0.75;
        }

        const svg = d3.select(normalizedSvgRef.current)
            .attr("width", width)
            .attr("viewBox", `0 0 ${width} ${height}`)
            .attr("preserveAspectRatio", "xMidYMid meet")
            .style("color", lineFade);
    
        svg.selectAll("*").remove();

        // Calculate x-scale based on ZT_timepoint data from all selected genes
        // For human data, include BOTH ext_timepoint and int_timepoint to calculate scale
        let xMin = 6;
        let xMax = 52;
        const allXValues = [];
        
        // Collect all ZT_timepoint values from error bar data (mouse) and patient data (human)
        if (normalizedGenes.length > 0) {
            normalizedGenes.forEach(selectedGene => {
                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                // Collect from error bar data (mouse)
                if (errorBarData[uniqueKey] && errorBarData[uniqueKey].length > 0) {
                    errorBarData[uniqueKey].forEach(point => {
                        allXValues.push(point.ZT_timepoint);
                    });
                }
                // Collect from patient data (human) - use feature_id from sineParams to look up patient data
                // Collect BOTH ext_timepoint and int_timepoint to calculate scale based on all timepoints
                const params = sineParams[uniqueKey];
                const featureId = params?.feature_id;
                if (featureId && patientData[featureId] && Object.keys(patientData[featureId]).length > 0) {
                    Object.values(patientData[featureId]).forEach(patientPoints => {
                        patientPoints.forEach(point => {
                            // Add both external and internal timepoints to scale calculation
                            if (point.ext_timepoint !== undefined) {
                                allXValues.push(point.ext_timepoint);
                            }
                            if (point.int_timepoint !== undefined) {
                                allXValues.push(point.int_timepoint);
                            }
                        });
                    });
                }
            });
            
            if (allXValues.length > 0) {
                xMin = d3.min(allXValues) - 2; // Subtract 2 from minimum
                xMax = d3.max(allXValues) + 2; // Add 2 to maximum
            }
        }

        // Calculate adaptive y-axis based on normalized data (same logic as main graph)
        let yMin = -1;
        let yMax = 1;
        const allYValues = [];
        let calculatedYTickStep = 0.2; // Default tick step, will be calculated from data
        
        if (normalizedGenes.length > 0) {
            // Add normalized sine curve values if enabled
            if (showSineCurve) {
                normalizedGenes.forEach(selectedGene => {
                    const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                    if (sineParams[uniqueKey]) {
                        const { amplitude, phase, base } = sineParams[uniqueKey];
                        const period = 24;
                        // Calculate phase_radians: (phase / period) * 2 * pi
                        const phase_radians = (phase / period) * 2 * Math.PI;
                        
                        // Normalize: New_MESOR = 0, New_amplitude = amplitude/MESOR
                        const normalizedMESOR = 0;
                        const normalizedAmplitude = base !== 0 ? amplitude / base : 0;
                        
                        // Calculate normalized sine curve values over the dynamic time domain
                        // Formula: New_MESOR + New_amplitude * sin(2 * pi * time_points / period + phase_radians)
                        const sineValues = d3.range(xMin, xMax, 0.1).map(t => 
                            normalizedMESOR + normalizedAmplitude * Math.sin(2 * Math.PI * t / period + phase_radians)
                        );
                        allYValues.push(...sineValues);
                    }
                });
            }
            
            // Add normalized error bar data (New_mean_expression ± New_st_error) for mouse data
            normalizedGenes.forEach(selectedGene => {
                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                if (errorBarData[uniqueKey] && errorBarData[uniqueKey].length > 0 && sineParams[uniqueKey]) {
                    const MESOR = sineParams[uniqueKey].base;
                    if (MESOR !== 0) {
                        errorBarData[uniqueKey].forEach(point => {
                            // Normalize: New_mean_expression = (mean_expression/MESOR)-1, New_st_error = st_error/MESOR
                            const normalizedMean = (point.mean_expression / MESOR) - 1;
                            const normalizedStError = point.st_error / MESOR;
                            
                            allYValues.push(normalizedMean - normalizedStError);
                            allYValues.push(normalizedMean + normalizedStError);
                            allYValues.push(normalizedMean);
                        });
                    }
                }
            });
            
            if (allYValues.length > 0) {
                // First, get the raw min/max without padding
                const rawYMin = d3.min(allYValues);
                const rawYMax = d3.max(allYValues);
                const rawYRange = rawYMax - rawYMin;
                
                // Determine appropriate tick step based on the raw range (before padding)
                // More granular steps for very small ranges in normalized graph
                if (rawYRange <= 0.01) {
                    calculatedYTickStep = 0.001; // For extremely small ranges (0-0.01)
                } else if (rawYRange <= 0.05) {
                    calculatedYTickStep = 0.005; // For very small ranges (0.01-0.05)
                } else if (rawYRange <= 0.1) {
                    calculatedYTickStep = 0.01; // For very small ranges (0.05-0.1)
                } else if (rawYRange <= 0.5) {
                    calculatedYTickStep = 0.05; // For small ranges (0.1-0.5)
                } else if (rawYRange <= 1) {
                    calculatedYTickStep = 0.1; // For small ranges (0.5-1)
                } else if (rawYRange <= 5) {
                    calculatedYTickStep = 0.5; // For small ranges (1-5)
                } else if (rawYRange <= 20) {
                    calculatedYTickStep = 1; // For medium-small ranges (5-20)
                } else if (rawYRange <= 50) {
                    calculatedYTickStep = 5; // For medium ranges (20-50)
                } else if (rawYRange <= 100) {
                    calculatedYTickStep = 10; // For medium-large ranges (50-100)
                } else if (rawYRange <= 500) {
                    calculatedYTickStep = 50; // For large ranges (100-500)
                } else if (rawYRange <= 1000) {
                    calculatedYTickStep = 100; // For very large ranges (500-1000)
                } else if (rawYRange <= 5000) {
                    calculatedYTickStep = 500; // For extremely large ranges (1000-5000)
                } else {
                    calculatedYTickStep = 1000; // For huge ranges (5000+)
                }
                
                // Add adaptive padding: use percentage-based padding for small ranges to avoid excessive margins
                let padding;
                if (rawYRange <= 0.5) {
                    // For very small ranges, use 5% of range as padding
                    padding = rawYRange * 0.05;
                } else if (rawYRange <= 1) {
                    // For small ranges, use 3% of range as padding
                    padding = rawYRange * 0.03;
                } else if (rawYRange <= 5) {
                    // For small-medium ranges, use 2% of range or tick step, whichever is smaller
                    padding = Math.min(rawYRange * 0.02, calculatedYTickStep * 0.5);
                } else {
                    // For larger ranges, use tick step based padding (1.5 times the tick step)
                    padding = calculatedYTickStep * 1.5;
                }
                
                yMin = rawYMin - padding;
                yMax = rawYMax + padding;
            }
        }

        // Create scales
        const xScale = d3.scaleLinear()
            .domain([xMin, xMax])
            .range([marginUnit * 10, width - marginUnit * 10]);

        const yScale = d3.scaleLinear()
            .domain([yMin, yMax])
            .range([height - marginUnit * 7, marginUnit * 2]);

        // Generate x-axis ticks every 6 hours (same as main graph)
        const xTickStep = 6;
        const xTicks = [];
        for (let tick = Math.ceil(xMin / xTickStep) * xTickStep; tick <= xMax; tick += xTickStep) {
            xTicks.push(tick);
        }

        // Calculate adaptive y-axis ticks based on data range (same logic as main graph)
        const yRange = yMax - yMin;
        let yTickStep;
        let yTicks = [];
        
        // Use the tick step we calculated earlier, or recalculate if no data
        if (allYValues.length > 0) {
            yTickStep = calculatedYTickStep;
            
            // Generate ticks from yMin to yMax with the calculated step
            // Use proper rounding to avoid floating point precision issues
            const startTick = Math.ceil(yMin / yTickStep) * yTickStep;
            const endTick = Math.floor(yMax / yTickStep) * yTickStep;
            
            // Calculate number of ticks needed
            const numTicks = Math.round((endTick - startTick) / yTickStep) + 1;
            
            if (numTicks <= 15) {
                // Generate all ticks without gaps
                // Use integer-based counting to avoid floating point errors
                const numSteps = Math.round((endTick - startTick) / yTickStep);
                for (let i = 0; i <= numSteps; i++) {
                    // Calculate tick value precisely to avoid floating point errors
                    const tick = Math.round((startTick + i * yTickStep) * 100000) / 100000;
                    if (tick >= yMin && tick <= yMax) {
                        yTicks.push(tick);
                    }
                }
            } else {
                // If too many ticks, use a larger step but ensure it's a multiple of the original step
                // Find a step that gives us approximately 10-12 ticks
                const targetTicks = 12;
                const adjustedStep = Math.ceil((endTick - startTick) / (targetTicks - 1) / yTickStep) * yTickStep;
                const numSteps = Math.round((endTick - startTick) / adjustedStep);
                for (let i = 0; i <= numSteps; i++) {
                    const tick = Math.round((startTick + i * adjustedStep) * 100000) / 100000;
                    if (tick >= yMin && tick <= yMax) {
                        yTicks.push(tick);
                    }
                }
            }
        } else {
            // Default ticks if no data - ensure we cover the full range from yMin to yMax
            // For normalized graph default range of -1 to 1, use step of 0.5
            yTickStep = 0.5;
            const startTick = Math.ceil(yMin / yTickStep) * yTickStep;
            const endTick = Math.floor(yMax / yTickStep) * yTickStep;
            const numSteps = Math.round((endTick - startTick) / yTickStep);
            for (let i = 0; i <= numSteps; i++) {
                const tick = Math.round((startTick + i * yTickStep) * 100000) / 100000;
                if (tick >= yMin && tick <= yMax) {
                    yTicks.push(tick);
                }
            }
        }
        
        // Format function for y-axis labels - adaptive based on tick step for small values
        const formatYAxisLabel = (d) => {
            if (Math.abs(d) >= 100) {
                // For numbers >= 100, show as integers only (no decimals)
                return Math.round(d).toLocaleString('en-US');
            } else if (Math.abs(d) >= 1) {
                // For numbers between 1 and 100, show up to 1 decimal place
                return d.toFixed(1);
            } else {
                // For numbers < 1, determine decimal places based on tick step
                // Calculate number of decimal places needed based on tick step
                let decimalPlaces = 2; // Default
                if (yTickStep <= 0.001) {
                    decimalPlaces = 4; // For very small tick steps (0.001 or smaller)
                } else if (yTickStep <= 0.01) {
                    decimalPlaces = 3; // For small tick steps (0.01)
                } else if (yTickStep <= 0.1) {
                    decimalPlaces = 2; // For medium-small tick steps (0.1)
                } else {
                    decimalPlaces = 1; // For larger tick steps (0.5)
                }
                
                // Format with appropriate decimal places, but remove trailing zeros
                const formatted = d.toFixed(decimalPlaces);
                // Remove trailing zeros and decimal point if not needed, but keep at least one digit
                const cleaned = formatted.replace(/\.?0+$/, '');
                return cleaned === '' ? '0' : cleaned;
            }
        };

        // Draw axes - x-axis matches original graph exactly
        svg.append("g")
            .attr("transform", `translate(0, ${height - marginUnit * 7})`)
            .attr("class", "axis is-x")
            .call(d3.axisBottom(xScale)
                .tickValues(xTicks)
                .tickFormat(d => `${d}`)
                .tickSize(0))
            .selectAll("text")
            .attr("dy", null)
            .attr("y", 0)
            .style("fill", textFade)
            .style("color", textFade)
            .style("text-anchor", "start")
            .style("dominant-baseline", "hanging")
            .style("font-size", marginUnit * 3)
            .attr("transform", `translate(${marginUnit * 3}, ${marginUnit * 3})`);

        svg.append("g")
            .attr("transform", `translate(${marginUnit * 10}, 0)`)
            .attr("class", "axis is-y")
            .call(d3.axisLeft(yScale)
                .tickValues(yTicks)
                .tickFormat(formatYAxisLabel)
                .tickSize(0))
            .selectAll("text")
            .attr("dy", null)
            .attr("x", 0)
            .style("color", textFade)
            .style("text-anchor", "end")
            .style("dominant-baseline", "central")
            .style("font-size", marginUnit * 3)
            .attr("transform", `translate(${marginUnit * -3}, 0)`);

        // Gridlines - use same xTicks as main graph (every 6 hours)
        const makeXGridlines = () => d3.axisBottom(xScale)
            .tickValues(xTicks)
            .tickSize(-height + marginUnit * 14)
            .tickFormat("");

        const makeYGridlines = () => d3.axisLeft(yScale)
            .tickValues(yTicks)
            .tickSize(-width + marginUnit * 20)
            .tickFormat("");

        // X-Gridlines
        svg.append("g")
            .attr("class", "grid x-grid")
            .attr("transform", `translate(0, ${height + marginUnit * 2})`)
            .attr("stroke-dasharray", "4,4")
            .call(makeXGridlines()
                .tickSize(-height)
                .tickFormat(""))
            .selectAll(".domain")
            .style("display", "none");

        svg.selectAll(".grid.x-grid .tick line")
            .style("display", (d, i) => i === 0 ? "none" : "block");

        // Y-Gridlines
        svg.append("g")
            .attr("class", "grid y-grid")
            .attr("transform", `translate(${marginUnit * 10}, 0)`)
            .call(makeYGridlines()
                .tickSize(-width + marginUnit * 20)
                .tickFormat(""))
            .selectAll(".domain")
            .style("display", "none");

        // No clipping path needed - y-axis adapts to data range

        // Normalized Sinuskurven für alle ausgewählten Gene berechnen und hinzufügen
        if (normalizedGenes.length > 0 && showSineCurve) {
            normalizedGenes.forEach((selectedGene) => {
                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                if (sineParams[uniqueKey]) {
                    const { amplitude, phase, base, pvalue } = sineParams[uniqueKey];
                    const colorIndex = getGeneColor(uniqueKey);
                    const color = geneColors[colorIndex];
                    const period = 24;
                    
                    // Normalize: New_MESOR = 0, New_amplitude = amplitude/MESOR
                    const normalizedAmplitude = base !== 0 ? amplitude / base : 0;
                    const normalizedMESOR = 0;

                    // Use dynamic x domain for normalized sine curve
                    // For human data: use cosine formula from test.js (normalized)
                    // For mouse data: use sine formula (normalized)
                    const sineData = d3.range(xMin, xMax, 0.1).map(t => {
                        let normalizedValue;
                        if (selectedSpecies === 'human') {
                            // Normalized formula from test.js: (amplitude * cos((2 * pi / 24) * (t - phase)) + base) normalized
                            // First calculate the original value, then normalize
                            const originalValue = amplitude * Math.cos((2 * Math.PI / period) * (t - phase)) + base;
                            // Normalize: (value / MESOR) - 1, but since normalizedMESOR = 0, we use normalizedAmplitude
                            normalizedValue = base !== 0 ? (originalValue / base) - 1 : normalizedAmplitude * Math.cos((2 * Math.PI / period) * (t - phase));
                        } else {
                            // Original normalized formula for mouse data
                            const phase_radians = (phase / period) * 2 * Math.PI;
                            normalizedValue = normalizedMESOR + normalizedAmplitude * Math.sin(2 * Math.PI * t / period + phase_radians);
                        }
                        return { x: t, y: normalizedValue };
                    }).sort((a, b) => a.x - b.x);
        
            const sineLine = d3.line()
                .x(d => xScale(d.x))
                .y(d => yScale(d.y))
                .curve(d3.curveNatural);
        
            // Sinuskurve zeichnen
            const path = svg.append("path")
                .datum(sineData)
                .attr("fill", "none")
                        .attr("stroke", color)
                .attr("stroke-width", 3)
                        .attr("d", sineLine)
                        .attr("class", `gene-curve gene-${selectedGene.gene.replace(/\s+/g, '-')}`);
            
            // Make line dashed if p-value > 0.05
            if (pvalue !== undefined && pvalue > 0.05) {
                path.attr("stroke-dasharray", "5,5");
            }
                }
            });
        }
        
        // Normalized Error bars and dots for all selected genes
        if (normalizedGenes.length > 0) {
            normalizedGenes.forEach((selectedGene) => {
                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                
                if (errorBarData[uniqueKey] && errorBarData[uniqueKey].length > 0) {
                    const sineParam = sineParams[uniqueKey];
                    if (sineParam && sineParam.base !== 0) {
                        const colorIndex = getGeneColor(uniqueKey);
                        const color = geneColors[colorIndex];
                        const MESOR = sineParam.base;
                        const errorBars = errorBarData[uniqueKey];

                        // Draw normalized error bars (vertical lines)
                        errorBars.forEach(point => {
                            // Normalize: New_mean_expression = (mean_expression/MESOR)-1, New_st_error = st_error/MESOR
                            const normalizedMean = (point.mean_expression / MESOR) - 1;
                            const normalizedStError = point.st_error / MESOR;
                            
                            const x = xScale(point.ZT_timepoint);
                            const yMean = yScale(normalizedMean);
                            const yTop = yScale(normalizedMean + normalizedStError);
                            const yBottom = yScale(normalizedMean - normalizedStError);

                            // Vertical line for error bar
                            svg.append("line")
                                .attr("x1", x)
                                .attr("x2", x)
                                .attr("y1", yTop)
                                .attr("y2", yBottom)
                                .attr("stroke", color)
                                .attr("stroke-width", 2)
                                .attr("class", `error-bar error-bar-${selectedGene.gene.replace(/\s+/g, '-')}`);

                            // Horizontal caps at top and bottom of error bar
                            const capWidth = 4;
                            svg.append("line")
                                .attr("x1", x - capWidth)
                                .attr("x2", x + capWidth)
                                .attr("y1", yTop)
                                .attr("y2", yTop)
                                .attr("stroke", color)
                                .attr("stroke-width", 2)
                                .attr("class", `error-bar-cap error-bar-cap-${selectedGene.gene.replace(/\s+/g, '-')}`);

                            svg.append("line")
                                .attr("x1", x - capWidth)
                                .attr("x2", x + capWidth)
                                .attr("y1", yBottom)
                                .attr("y2", yBottom)
                                .attr("stroke", color)
                                .attr("stroke-width", 2)
                                .attr("class", `error-bar-cap error-bar-cap-${selectedGene.gene.replace(/\s+/g, '-')}`);

                            // Dot at normalized mean expression
                            svg.append("circle")
                                .attr("cx", x)
                                .attr("cy", yMean)
                                .attr("r", 4)
                                .attr("fill", color)
                                .attr("stroke", mainCard)
                                .attr("stroke-width", 1)
                                .attr("class", `error-bar-dot error-bar-dot-${selectedGene.gene.replace(/\s+/g, '-')}`);
                        });
                    }
                }
            });
        }

        // X-Achsen-Beschriftung
        svg.append("text")
            .attr("class", "axis-label x-axis-label")
            .attr("text-anchor", "end")
            .style("dominant-baseline", "hanging")
            .attr("x", width - (marginUnit * 10))
            .attr("y", height - (marginUnit * 7))
            .attr("transform", `translate(0, ${marginUnit * 2.8})`)
            .style("font-family", "Diatype, sans-serif")
            .style("font-size", marginUnit * 3)
            .style("fill", textFade)
            .text("time (h)");

        // Y-Achsen-Beschriftung
        svg.append("text")
            .attr("class", "axis-label y-axis-label")
            .attr("text-anchor", "start")
            .style("dominant-baseline", "hanging")
            .attr("text-size", marginUnit)
            .attr("x", marginUnit * 13)
            .attr("y", marginUnit * 3.5)
            .style("font-family", "Diatype, sans-serif")
            .style("font-size", marginUnit * 3)
            .style("fill", textFade)
            .text("normalized expression");

        // Title with all gene names
        if (normalizedGenes.length > 0) {
        svg.append("text")
            .attr("class", "graph-title")
            .attr("x", width - (marginUnit * 10))
            .attr("y", marginUnit * 3.5)
            .attr("text-anchor", "end")
            .style("dominant-baseline", "hanging")
            .style("font-family", "Diatype, sans-serif")
            .style("font-size", marginUnit * 3)
            .style("fill", textFade)
                .text(normalizedGenes.map(sg => sg.gene).join(", "))
            .style("display", "none"); // Standardmäßig unsichtbar
        }
    }

  return (
    <div className="page">
      <main className="main">
        <div className="filter-wrapper">
            <div className="header-content-wrapper">
            <div className="header-wrapper">
                <div className="header-content">
                    <div className="info-wrapper">
                        <h1 className="header-fade">CircMedDB</h1>
                        <button 
                            className="info-button"
                            onClick={openAllStudiesPopUp}
                            aria-label="View all available studies"
                        >
                            <svg className="fill-svg" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                <path d="M9.96094 19.9219C15.459 19.9219 19.9219 15.459 19.9219 9.96094C19.9219 4.46289 15.459 0 9.96094 0C4.46289 0 0 4.46289 0 9.96094C0 15.459 4.46289 19.9219 9.96094 19.9219ZM9.96094 18.2617C5.37109 18.2617 1.66016 14.5508 1.66016 9.96094C1.66016 5.37109 5.37109 1.66016 9.96094 1.66016C14.5508 1.66016 18.2617 5.37109 18.2617 9.96094C18.2617 14.5508 14.5508 18.2617 9.96094 18.2617Z"/>
                                <path d="M8.25195 15.4297H12.2266C12.627 15.4297 12.9395 15.1367 12.9395 14.7363C12.9395 14.3555 12.627 14.0527 12.2266 14.0527H11.0156V9.08203C11.0156 8.55469 10.752 8.20312 10.2539 8.20312H8.41797C8.01758 8.20312 7.70508 8.50586 7.70508 8.88672C7.70508 9.28711 8.01758 9.58008 8.41797 9.58008H9.46289V14.0527H8.25195C7.85156 14.0527 7.53906 14.3555 7.53906 14.7363C7.53906 15.1367 7.85156 15.4297 8.25195 15.4297ZM9.87305 6.58203C10.5859 6.58203 11.1426 6.01562 11.1426 5.30273C11.1426 4.58984 10.5859 4.02344 9.87305 4.02344C9.16992 4.02344 8.60352 4.58984 8.60352 5.30273C8.60352 6.01562 9.16992 6.58203 9.87305 6.58203Z"/>
                            </svg>
                        </button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--size-8px)' }}>
                        <p className="detail-text small">Circadian medicine database by <br /><a target="_blank" rel="noopener noreferrer" href="https://www.achim-kramer-lab.de">Achim Kramer Lab</a> and <a target="_blank" rel="noopener noreferrer" href="https://libuchauer.github.io/">Lisa Buchauer Lab</a></p>
                    </div>
                </div>
                <div className="main-logo-wrapper">
                    <img className="logo" src="/circmeddb_logo.svg" alt="Logo"/>
                </div>
            </div>
            <p className="detail-text small">The circadian rhythm - the internal clock of our bodies - influences health, disease, and treatment. Circadian disruption plays a key role in many conditions, from infections and immune dysfunction to psychiatric and metabolic disorders. Our goal is to understand these mechanisms and develop clock-based diagnostics and therapies for clinical use.</p>
            </div>
            <div className="filter-card">
                <div className="headline-wrapper">
                    <h2>Select species</h2>
                            <SliderButtonGroup
                                options={[
                            { value: 'mouse', label: 'Mouse' },
                            { value: 'human', label: 'Human' }
                                ]}
                        activeValue={selectedSpecies}
                        onChange={(value) => setSelectedSpecies(value)}
                            />
                        </div>
            </div>
            {selectedSpecies && (
                <div className="filter-card">
                    <div className="headline-wrapper">
                        <h2>Search for studies and datasets</h2>
                        <div className="input-wrapper">
                        <svg className="fill-svg search-icon" viewBox="0 0 15 15" xmlns="http://www.w3.org/2000/svg">
                            <path d="M13.848 12.752L9.978 8.882C10.679 7.953 11.1 6.801 11.1 5.55C11.1 2.49 8.611 0 5.55 0C2.49 0 0 2.49 0 5.55C0 8.611 2.49 11.1 5.55 11.1C6.801 11.1 7.953 10.679 8.882 9.978L12.752 13.848C12.903 13.999 13.102 14.076 13.3 14.076C13.498 14.076 13.696 14 13.848 13.848C14.151 13.545 14.151 13.055 13.848 12.752ZM1.1 5.55C1.1 3.096 3.097 1.1 5.55 1.1C8.004 1.1 10 3.097 10 5.55C10 8.003 8.004 10 5.55 10C3.096 10 1.1 8.004 1.1 5.55Z"/>
                        </svg>
                        <input
                            type="text"
                            placeholder="Search studies"
                            value={studySearchTerm}
                            onChange={(e) => setStudySearchTerm(e.target.value)}
                        />
                    </div>
                </div>
                    <div className="headline-wrapper">
                        {availableStudies.length > 0 && (
                                <h3>Available studies</h3>
                        )}
                        <div className="radio-list">
                            {availableStudies.length > 0 ? (
                                availableStudies
                                    .slice(0, 20) // Show first 20 results (already filtered by search term from database)
                                    .map((study, index) => (
                                        <div className="radio-item" key={index}>
                                        <button
                                                className="radio-button"
                                                onClick={async () => {
                                                    // Get study ID from studies table, filtered by species
                                                    const { data: studyData, error } = await supabase
                                                        .from('studies')
                                                        .select('id, study_name')
                                                        .eq('study_name', study.name)
                                                        .eq('species', selectedSpecies)
                                                        .single();
                                                    
                                                    if (!error && studyData) {
                                                        setSelectedStudy(study.name);
                                                        setSelectedStudyId(studyData.id);
                                                        setSelectedTissue(null);
                                                        setSelectedTissueId(null);
                                                        setSelectedCondition(null);
                                                        setSelectedConditionId(null);
                                                        // Keep selected genes when changing study - user can select genes from different studies
                                                    } else {
                                                        console.error(`Could not find study "${study}" in studies table`);
                                                    }
                                }}
                            >
                                                <div className="radio-icon">
                                                    {selectedStudy === study.name && (
                                                        <div className="radio-ball"></div>
                                                    )}
                                                </div>
                                                <span>{study.displayName}</span>
                            </button>
                                            {study.description && (
                                                <button 
                                                    className="info-button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        openPopUp('study', study.displayName, study.description);
                                                    }}
                                                    aria-label={`Info about ${study.displayName}`}
                            >
                                                    <svg className="fill-svg" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                                        <path d="M9.96094 19.9219C15.459 19.9219 19.9219 15.459 19.9219 9.96094C19.9219 4.46289 15.459 0 9.96094 0C4.46289 0 0 4.46289 0 9.96094C0 15.459 4.46289 19.9219 9.96094 19.9219ZM9.96094 18.2617C5.37109 18.2617 1.66016 14.5508 1.66016 9.96094C1.66016 5.37109 5.37109 1.66016 9.96094 1.66016C14.5508 1.66016 18.2617 5.37109 18.2617 9.96094C18.2617 14.5508 14.5508 18.2617 9.96094 18.2617Z"/>
                                                        <path d="M8.25195 15.4297H12.2266C12.627 15.4297 12.9395 15.1367 12.9395 14.7363C12.9395 14.3555 12.627 14.0527 12.2266 14.0527H11.0156V9.08203C11.0156 8.55469 10.752 8.20312 10.2539 8.20312H8.41797C8.01758 8.20312 7.70508 8.50586 7.70508 8.88672C7.70508 9.28711 8.01758 9.58008 8.41797 9.58008H9.46289V14.0527H8.25195C7.85156 14.0527 7.53906 14.3555 7.53906 14.7363C7.53906 15.1367 7.85156 15.4297 8.25195 15.4297ZM9.87305 6.58203C10.5859 6.58203 11.1426 6.01562 11.1426 5.30273C11.1426 4.58984 10.5859 4.02344 9.87305 4.02344C9.16992 4.02344 8.60352 4.58984 8.60352 5.30273C8.60352 6.01562 9.16992 6.58203 9.87305 6.58203Z"/>
                                </svg>
                            </button>
                                            )}
                        </div>
                                    ))
                            ) : studySearchTerm ? (
                                <h3>No studies found matching "{studySearchTerm}"</h3>
                            ) : (
                                <h3>Loading studies from database...</h3>
                            )}
                </div>
                </div>
                {selectedGenes.length > 0 && (
                    <div className="headline-wrapper">
                        <h3>Selected genes ({selectedGenes.length})</h3>
                        <div className="radio-list">
                            {selectedGenes.map((selectedGene) => {
                                const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                                const colorIndex = getGeneColor(uniqueKey);
                                const color = geneColors[colorIndex];
                                return (
                                    <div
                                        key={`${selectedGene.gene}-${selectedGene.study}-${selectedGene.tissue}-${selectedGene.condition}`}
                                        className="radio-item"
                                    >
                                        <div className="selected-gene-item-content">
                                            <div className="selected-gene-icon">
                                                <div className="selected-gene-icon-ball" style={{ backgroundColor: color }}></div>
                    </div>
                                            <span className="parameter-tag">
                                                {selectedGene.gene} ({getStudyDisplayName(selectedGene.study)})
                                            </span>
                    </div>
                                        
                                        <button className="delete-button"
                                            onClick={() => {
                                                setSelectedGenes(prev => prev.filter(sg => 
                                                    sg.gene !== selectedGene.gene || 
                                                    sg.study !== selectedGene.study || 
                                                    sg.tissue !== selectedGene.tissue || 
                                                    sg.condition !== selectedGene.condition
                                                ));
                                            }}
                                            aria-label={`Remove ${selectedGene.gene}`}
                                        >
                                            <svg className="fill-svg" viewBox="0 0 15 17" xmlns="http://www.w3.org/2000/svg">
<path d="M5.20662 14.542C5.50104 14.542 5.69474 14.3588 5.687 14.0916L5.44681 5.92367C5.43906 5.6565 5.24537 5.48093 4.96644 5.48093C4.67201 5.48093 4.47832 5.66413 4.48607 5.93131L4.71851 14.0916C4.72625 14.3664 4.91995 14.542 5.20662 14.542ZM7.50002 14.542C7.79444 14.542 8.00364 14.3588 8.00364 14.0916V5.93131C8.00364 5.66413 7.79444 5.48093 7.50002 5.48093C7.2056 5.48093 7.00415 5.66413 7.00415 5.93131V14.0916C7.00415 14.3588 7.2056 14.542 7.50002 14.542ZM9.80115 14.542C10.0801 14.542 10.2738 14.3664 10.2815 14.0916L10.514 5.93131C10.5217 5.66413 10.328 5.48093 10.0336 5.48093C9.75466 5.48093 9.56099 5.6565 9.55322 5.93131L9.32075 14.0916C9.31306 14.3588 9.50672 14.542 9.80115 14.542ZM4.09867 3.48856H5.33059V1.85497C5.33059 1.41985 5.64051 1.13741 6.10539 1.13741H8.87915C9.344 1.13741 9.65398 1.41985 9.65398 1.85497V3.48856H10.8859V1.77863C10.8859 0.671757 10.1575 0 8.96436 0H6.02016C4.82697 0 4.09867 0.671757 4.09867 1.77863V3.48856ZM0.581097 4.09925H14.4267C14.7444 4.09925 15 3.83207 15 3.51909C15 3.20611 14.7444 2.94657 14.4267 2.94657H0.581097C0.271178 2.94657 0 3.20611 0 3.51909C0 3.8397 0.271178 4.09925 0.581097 4.09925ZM3.95146 17H11.0563C12.1643 17 12.9081 16.2901 12.9623 15.1985L13.5047 3.9542H12.2572L11.7381 15.0687C11.7227 15.5268 11.3895 15.8473 10.9324 15.8473H4.05993C3.6183 15.8473 3.28513 15.5191 3.26189 15.0687L2.71178 3.9542H1.49536L2.04546 15.2061C2.09969 16.2977 2.828 17 3.95146 17Z"/>
</svg>

                                        </button>
                    </div>
                                );
                            })}
                          </div>
                </div>
                )}
            </div>
            )}
            {selectedStudy && (
                <div className="filter-card">
                    <div className="headline-wrapper">
                            <h3>Select tissue</h3>
                        {availableTissues.length > 0 && (
                            <div className="radio-list">
                                {availableTissues.map((tissue, index) => (
                                    <div className="radio-item" key={tissue.id}>
                                        <button
                                            className="radio-button"
                                            onClick={() => {
                                                setSelectedTissue(tissue.name);
                                                setSelectedTissueId(tissue.id);
                                                setSelectedCondition(null);
                                                setSelectedConditionId(null);
                                                // Keep selected genes when changing tissue
                                            }}
                                        >
                                            <div className="radio-icon">
                                                {selectedTissue === tissue.name && (
                                                    <div className="radio-ball"></div>
                                                )}
                </div>
                                            <span>{tissue.displayName}</span>
                                        </button>
                                        {tissue.description && (
                                            <button 
                                                className="info-button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    openPopUp('tissue', tissue.displayName, tissue.description);
                                                }}
                                                aria-label={`Info about ${tissue.displayName}`}
                                            >
                                                <svg className="fill-svg" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                                    <path d="M9.96094 19.9219C15.459 19.9219 19.9219 15.459 19.9219 9.96094C19.9219 4.46289 15.459 0 9.96094 0C4.46289 0 0 4.46289 0 9.96094C0 15.459 4.46289 19.9219 9.96094 19.9219ZM9.96094 18.2617C5.37109 18.2617 1.66016 14.5508 1.66016 9.96094C1.66016 5.37109 5.37109 1.66016 9.96094 1.66016C14.5508 1.66016 18.2617 5.37109 18.2617 9.96094C18.2617 14.5508 14.5508 18.2617 9.96094 18.2617Z"/>
                                                    <path d="M8.25195 15.4297H12.2266C12.627 15.4297 12.9395 15.1367 12.9395 14.7363C12.9395 14.3555 12.627 14.0527 12.2266 14.0527H11.0156V9.08203C11.0156 8.55469 10.752 8.20312 10.2539 8.20312H8.41797C8.01758 8.20312 7.70508 8.50586 7.70508 8.88672C7.70508 9.28711 8.01758 9.58008 8.41797 9.58008H9.46289V14.0527H8.25195C7.85156 14.0527 7.53906 14.3555 7.53906 14.7363C7.53906 15.1367 7.85156 15.4297 8.25195 15.4297ZM9.87305 6.58203C10.5859 6.58203 11.1426 6.01562 11.1426 5.30273C11.1426 4.58984 10.5859 4.02344 9.87305 4.02344C9.16992 4.02344 8.60352 4.58984 8.60352 5.30273C8.60352 6.01562 9.16992 6.58203 9.87305 6.58203Z"/>
                                                </svg>
                                            </button>
                                        )}
                </div>
                                ))}
            </div>
                        )}
                        {availableTissues.length === 0 && (
                            <p>Loading tissues...</p>
                    )}
                </div>
            </div>
            )}
            {selectedStudy && selectedTissue && (
                <div className="filter-card">
                    <div className="headline-wrapper">
                            <h3>Select condition</h3>
                        {availableConditions.length > 0 && (
                            <div className="radio-list">
                                {availableConditions.map((condition, index) => (
                                    <div className="radio-item" key={condition.id}>
                                    <button 
                                        className="radio-button"
                                                onClick={() => {
                                                    setSelectedCondition(condition.name);
                                                    setSelectedConditionId(condition.id);
                                                    // Keep selected genes when changing condition
                                                }}
                                    >
                                        <div className="radio-icon">
                                                    {selectedCondition === condition.name && (
                                                        <div className="radio-ball"></div>
                                                    )}
                                        </div>
                                            <span>{condition.displayName}</span>
                                    </button>
                                        {condition.description && (
                                            <button 
                                                className="info-button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    openPopUp('condition', condition.displayName, condition.description);
                                                }}
                                                aria-label={`Info about ${condition.displayName}`}
                                            >
                                                <svg className="fill-svg" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                                    <path d="M9.96094 19.9219C15.459 19.9219 19.9219 15.459 19.9219 9.96094C19.9219 4.46289 15.459 0 9.96094 0C4.46289 0 0 4.46289 0 9.96094C0 15.459 4.46289 19.9219 9.96094 19.9219ZM9.96094 18.2617C5.37109 18.2617 1.66016 14.5508 1.66016 9.96094C1.66016 5.37109 5.37109 1.66016 9.96094 1.66016C14.5508 1.66016 18.2617 5.37109 18.2617 9.96094C18.2617 14.5508 14.5508 18.2617 9.96094 18.2617Z"/>
                                                    <path d="M8.25195 15.4297H12.2266C12.627 15.4297 12.9395 15.1367 12.9395 14.7363C12.9395 14.3555 12.627 14.0527 12.2266 14.0527H11.0156V9.08203C11.0156 8.55469 10.752 8.20312 10.2539 8.20312H8.41797C8.01758 8.20312 7.70508 8.50586 7.70508 8.88672C7.70508 9.28711 8.01758 9.58008 8.41797 9.58008H9.46289V14.0527H8.25195C7.85156 14.0527 7.53906 14.3555 7.53906 14.7363C7.53906 15.1367 7.85156 15.4297 8.25195 15.4297ZM9.87305 6.58203C10.5859 6.58203 11.1426 6.01562 11.1426 5.30273C11.1426 4.58984 10.5859 4.02344 9.87305 4.02344C9.16992 4.02344 8.60352 4.58984 8.60352 5.30273C8.60352 6.01562 9.16992 6.58203 9.87305 6.58203Z"/>
                                                </svg>
                                            </button>
                        )}
                    </div>
                                ))}
                </div>
                        )}
                        {availableConditions.length === 0 && !loading && (
                            <p>No conditions available for this study.</p>
                        )}
                    </div>
                </div>
            )}
            <div className="filter-card">
                    <div className="headline-wrapper">
                    <h2>Search for genes</h2>
                        <div className="input-wrapper">
                            <svg className="fill-svg search-icon" viewBox="0 0 15 15" xmlns="http://www.w3.org/2000/svg">
                                <path d="M13.848 12.752L9.978 8.882C10.679 7.953 11.1 6.801 11.1 5.55C11.1 2.49 8.611 0 5.55 0C2.49 0 0 2.49 0 5.55C0 8.611 2.49 11.1 5.55 11.1C6.801 11.1 7.953 10.679 8.882 9.978L12.752 13.848C12.903 13.999 13.102 14.076 13.3 14.076C13.498 14.076 13.696 14 13.848 13.848C14.151 13.545 14.151 13.055 13.848 12.752ZM1.1 5.55C1.1 3.096 3.097 1.1 5.55 1.1C8.004 1.1 10 3.097 10 5.55C10 8.003 8.004 10 5.55 10C3.096 10 1.1 8.004 1.1 5.55Z"/>
                            </svg>
                            <input
                                type="text"
                                placeholder="Search"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            disabled={!selectedStudy || !selectedTissue || !selectedCondition}
                            />
                        </div>
                    </div>
                    <div className={styles.headlineWrapper}>
                        <div className="headline-wrapper">
                        {selectedStudy && selectedTissue && selectedCondition && availableGenes.length > 0 && <h3>Suggestions</h3>}
                        {(!selectedStudy || !selectedTissue || !selectedCondition) && (
                            <h3>Please select a study, tissue, and condition first</h3>
                        )}
                        {selectedStudy && selectedTissue && selectedCondition && (
                            <div className="button-wrapper">
                                {availableGenes.length > 0 ? (
                                    availableGenes
                                        .slice(0, 20) // Show first 20 results (already filtered by search term from database)
                                        .map((gene, index) => {
                                            const isSelected = selectedGenes.some(sg => sg.gene === gene && sg.study === selectedStudy && sg.tissue === selectedTissue && sg.condition === selectedCondition);
                                            const selectedGeneObj = selectedGenes.find(sg => sg.gene === gene && sg.study === selectedStudy && sg.tissue === selectedTissue && sg.condition === selectedCondition);
                                            const geneColor = selectedGeneObj ? geneColors[getGeneColor(getGeneKey(selectedGeneObj.gene, selectedGeneObj.study, selectedGeneObj.tissue, selectedGeneObj.condition))] : null;
                                            
                                            return (
                                                <button 
                                                    className={`gene-button ${isSelected ? 'active' : ''}`}
                                                key={index}
                                                    style={isSelected && geneColor ? {
                                                        backgroundColor: geneColor,
                                                        borderColor: geneColor
                                                    } : {}}
                                                onClick={() => {
                                                        if (isSelected) {
                                                            // Remove gene if already selected (with same context)
                                                            setSelectedGenes(prev => prev.filter(sg => 
                                                                !(sg.gene === gene && sg.study === selectedStudy && sg.tissue === selectedTissue && sg.condition === selectedCondition)
                                                            ));
                                                        } else {
                                                            // Add gene if not at max (10) - include current study/tissue/condition context
                                                            if (selectedGenes.length < 10 && selectedStudy && selectedTissue && selectedCondition) {
                                                                setSelectedGenes(prev => [...prev, {
                                                                    gene: gene,
                                                                    study: selectedStudy,
                                                                    tissue: selectedTissue,
                                                                    condition: selectedCondition
                                                                }]);
                                                            } else if (selectedGenes.length >= 10) {
                                                                alert("Maximum of 10 genes can be selected at once.");
                                                            }
                                                        }
                                                    }}
                                                    disabled={!isSelected && selectedGenes.length >= 10}
                                            >
                                                {gene}
                                            </button>
                                            );
                                        })
                                ) : searchTerm ? (
                                    <h3>No genes found matching "{searchTerm}"</h3>
                                ) : (
                                    <h3>Loading genes from database...</h3>
                                )}
                            </div>
                        )}
                        </div>
                    </div>
                  </div>
            {selectedSpecies === 'human' && selectedStudy && selectedTissue && selectedCondition && (
                <div className="filter-card">

                    <div className="headline-wrapper">
                        <h2>Display options</h2>
                        <button 
                            className={`toggle-button ${showPatientGraphs ? 'active' : ''}`}
                            onClick={() => setShowPatientGraphs(prev => !prev)}
                        >
                            <span>Show patient graphs</span>
                            <div className="toggle-icon" 
                                style={{
                                    backgroundColor: showPatientGraphs ? "var(--main-accent)" : "var(--main-toggle)",
                                }}
                            >
                                <div className="toggle-ball has-shadow"
                                    style={{
                                        transform: showPatientGraphs ? "translateX(var(--size-20px))" : "translateX(0)",
                                    }}
                                >
                                </div>
                        </div>
                    </button>
                    <SliderButtonGroup
                        options={[
                            { value: 'internal', label: 'Internal time' },
                            { value: 'external', label: 'External time' }
                        ]}
                        activeValue={selectedTimeType}
                        onChange={(value) => {
                            setSelectedTimeType(value);
                            // Keep selected genes but clear data to trigger reload with new time type
                            setSineParams({});
                            setErrorBarData({});
                            setPatientData({});
                            // Keep geneColorMap to preserve color assignments
                        }}
                    />
                    </div>

                </div>
            )}
            {/* <div className="filter-card has-shadow">
                <h3>Display options</h3>
                {selectedGenes.length > 0 ? (
                        <div className="patient-wrapper">
                            <div className="headline-wrapper">
                                <h3>General</h3>
                                <div>
                                    <div className="divider"></div>
                                    <button 
                                        className={`toggle-button ${showSineCurve ? 'active' : ''}`}
                                    onClick={() => setShowSineCurve(prev => !prev)}
                                    >
                                    <span>Show sine curve</span>
                                        <div className="toggle-icon" 
                                            style={{
                                                backgroundColor: showSineCurve ? "var(--main-accent)" : "var(--main-toggle)",
                                            }}
                                        >
                                            <div className="toggle-ball has-shadow"
                                                style={{
                                                    transform: showSineCurve ? "translateX(var(--size-20px))" : "translateX(0)",
                                                }}
                                            >
                                            </div>
                                        </div>
                                    </button>
                                    <div className="divider"></div>
                                </div>
                            </div>
                    </div>
                ) : (
                    <h3>Select a gene to view the options</h3>
                )}
            </div> */}
                  <div className="footer-wrapper-desktop">
                    <Footer/>
                  </div>
        </div>
        <div className="result-over-wrapper">
            <div className="result-wrapper has-shadow">
                <div className="result-header-wrapper">
                <div className="info-wrapper" >
                    <h1>{selectedGenes.length > 0 ? "Results" : "Select a gene"}</h1>
                    <button className="info-button" onClick={openHowToUsePopUp}>
                        <svg className="fill-svg" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                            <path d="M9.96094 19.9219C15.459 19.9219 19.9219 15.459 19.9219 9.96094C19.9219 4.46289 15.459 0 9.96094 0C4.46289 0 0 4.46289 0 9.96094C0 15.459 4.46289 19.9219 9.96094 19.9219ZM9.96094 18.2617C5.37109 18.2617 1.66016 14.5508 1.66016 9.96094C1.66016 5.37109 5.37109 1.66016 9.96094 1.66016C14.5508 1.66016 18.2617 5.37109 18.2617 9.96094C18.2617 14.5508 14.5508 18.2617 9.96094 18.2617Z"/>
                            <path d="M8.25195 15.4297H12.2266C12.627 15.4297 12.9395 15.1367 12.9395 14.7363C12.9395 14.3555 12.627 14.0527 12.2266 14.0527H11.0156V9.08203C11.0156 8.55469 10.752 8.20312 10.2539 8.20312H8.41797C8.01758 8.20312 7.70508 8.50586 7.70508 8.88672C7.70508 9.28711 8.01758 9.58008 8.41797 9.58008H9.46289V14.0527H8.25195C7.85156 14.0527 7.53906 14.3555 7.53906 14.7363C7.53906 15.1367 7.85156 15.4297 8.25195 15.4297ZM9.87305 6.58203C10.5859 6.58203 11.1426 6.01562 11.1426 5.30273C11.1426 4.58984 10.5859 4.02344 9.87305 4.02344C9.16992 4.02344 8.60352 4.58984 8.60352 5.30273C8.60352 6.01562 9.16992 6.58203 9.87305 6.58203Z"/>
                        </svg>
                    </button>
                </div>
                <div className="headline-button-wrapper">
                    <div className="button-wrapper-mobile">
                                            <button
                            onClick={downloadSVG}
                            disabled={selectedGenes.length === 0}
                            className="download-button"
                            style={{
                                color: selectedGenes.length > 0 ? "var(--main-accent)" : "var(--fade-40)",
                                cursor: selectedGenes.length > 0 ? "pointer" : "not-allowed",
                            }}
                        >
                            <svg className="fill-svg download-icon" viewBox="0 0 17 17" xmlns="http://www.w3.org/2000/svg">
                                <path d="M8.10429 13.8275C8.1561 13.8822 8.21774 13.9255 8.28566 13.9551C8.35358 13.9848 8.42642 14 8.5 14C8.57358 14 8.64642 13.9848 8.71434 13.9551C8.78226 13.9255 8.8439 13.8822 8.89571 13.8275L12.8361 9.70432C12.941 9.5945 13 9.44556 13 9.29026C13 9.13495 12.941 8.98601 12.8361 8.87619C12.7311 8.76637 12.5888 8.70468 12.4404 8.70468C12.292 8.70468 12.1496 8.76637 12.0447 8.87619L9.05734 12.0079V0.583192C9.05734 0.42852 8.99862 0.280183 8.8941 0.170813C8.78958 0.0614433 8.64782 0 8.5 0C8.35218 0 8.21042 0.0614433 8.1059 0.170813C8.00138 0.280183 7.94266 0.42852 7.94266 0.583192V12.0079L4.95533 8.87619C4.90336 8.82181 4.84167 8.77868 4.77378 8.74925C4.70588 8.71982 4.63311 8.70468 4.55962 8.70468C4.48613 8.70468 4.41336 8.71982 4.34546 8.74925C4.27757 8.77868 4.21587 8.82181 4.16391 8.87619C4.11194 8.93056 4.07072 8.99512 4.0426 9.06616C4.01447 9.13721 4 9.21336 4 9.29026C4 9.36715 4.01447 9.4433 4.0426 9.51435C4.07072 9.58539 4.11194 9.64995 4.16391 9.70432L8.10429 13.8275Z"/>
                                <path d="M16.4333 11C16.283 11 16.1389 11.0527 16.0326 11.1464C15.9264 11.2402 15.8667 11.3674 15.8667 11.5V14.5C15.8667 14.8978 15.6876 15.2794 15.3687 15.5607C15.0499 15.842 14.6175 16 14.1667 16H2.83333C2.38247 16 1.95006 15.842 1.63125 15.5607C1.31244 15.2794 1.13333 14.8978 1.13333 14.5V11.5C1.13333 11.3674 1.07363 11.2402 0.967361 11.1464C0.86109 11.0527 0.716956 11 0.566667 11C0.416377 11 0.272243 11.0527 0.165973 11.1464C0.0597022 11.2402 0 11.3674 0 11.5V14.5C0 15.163 0.298511 15.7989 0.829864 16.2678C1.09296 16.4999 1.40531 16.6841 1.74906 16.8097C2.09282 16.9353 2.46125 17 2.83333 17H14.1667C14.9181 17 15.6388 16.7366 16.1701 16.2678C16.7015 15.7989 17 15.163 17 14.5V11.5C17 11.3674 16.9403 11.2402 16.834 11.1464C16.7278 11.0527 16.5836 11 16.4333 11Z"/>
                            </svg>
                            Download graph
                        </button>
                                                </div>
                </div>
                <div className="ix-wrapper">
                    <div className="button-wrapper-desktop">
                        {/* Download-Button */}
                        <button
                            onClick={downloadSVG}
                            disabled={selectedGenes.length === 0}
                            className="download-button"
                                                    style={{
                                color: selectedGenes.length > 0 ? "var(--main-accent)" : "var(--fade-40)",
                                cursor: selectedGenes.length > 0 ? "pointer" : "not-allowed",
                                                    }}
                                                >
                            <svg className="fill-svg download-icon" viewBox="0 0 17 17" xmlns="http://www.w3.org/2000/svg">
                                <path d="M8.10429 13.8275C8.1561 13.8822 8.21774 13.9255 8.28566 13.9551C8.35358 13.9848 8.42642 14 8.5 14C8.57358 14 8.64642 13.9848 8.71434 13.9551C8.78226 13.9255 8.8439 13.8822 8.89571 13.8275L12.8361 9.70432C12.941 9.5945 13 9.44556 13 9.29026C13 9.13495 12.941 8.98601 12.8361 8.87619C12.7311 8.76637 12.5888 8.70468 12.4404 8.70468C12.292 8.70468 12.1496 8.76637 12.0447 8.87619L9.05734 12.0079V0.583192C9.05734 0.42852 8.99862 0.280183 8.8941 0.170813C8.78958 0.0614433 8.64782 0 8.5 0C8.35218 0 8.21042 0.0614433 8.1059 0.170813C8.00138 0.280183 7.94266 0.42852 7.94266 0.583192V12.0079L4.95533 8.87619C4.90336 8.82181 4.84167 8.77868 4.77378 8.74925C4.70588 8.71982 4.63311 8.70468 4.55962 8.70468C4.48613 8.70468 4.41336 8.71982 4.34546 8.74925C4.27757 8.77868 4.21587 8.82181 4.16391 8.87619C4.11194 8.93056 4.07072 8.99512 4.0426 9.06616C4.01447 9.13721 4 9.21336 4 9.29026C4 9.36715 4.01447 9.4433 4.0426 9.51435C4.07072 9.58539 4.11194 9.64995 4.16391 9.70432L8.10429 13.8275Z"/>
                                <path d="M16.4333 11C16.283 11 16.1389 11.0527 16.0326 11.1464C15.9264 11.2402 15.8667 11.3674 15.8667 11.5V14.5C15.8667 14.8978 15.6876 15.2794 15.3687 15.5607C15.0499 15.842 14.6175 16 14.1667 16H2.83333C2.38247 16 1.95006 15.842 1.63125 15.5607C1.31244 15.2794 1.13333 14.8978 1.13333 14.5V11.5C1.13333 11.3674 1.07363 11.2402 0.967361 11.1464C0.86109 11.0527 0.716956 11 0.566667 11C0.416377 11 0.272243 11.0527 0.165973 11.1464C0.0597022 11.2402 0 11.3674 0 11.5V14.5C0 15.163 0.298511 15.7989 0.829864 16.2678C1.09296 16.4999 1.40531 16.6841 1.74906 16.8097C2.09282 16.9353 2.46125 17 2.83333 17H14.1667C14.9181 17 15.6388 16.7366 16.1701 16.2678C16.7015 15.7989 17 15.163 17 14.5V11.5C17 11.3674 16.9403 11.2402 16.834 11.1464C16.7278 11.0527 16.5836 11 16.4333 11Z"/>
                            </svg>
                            Download graph
                        </button>
                    </div>
                    </div>
                </div>
                <div className="result-content">

                    <div className="graph-wrapper">
                        <svg ref={svgRef} width={"100%"} height={"100%"}></svg>
                    </div>
                    
                </div>
            </div>
            <div className="result-wrapper has-shadow">
                <div className="result-header-wrapper normalized">
                    <div className="info-wrapper" >
                        <button className="text-button"
                            onClick={() => setShowNormalizedGraph(!showNormalizedGraph)}
                        >
                            <svg className="fill-svg download-icon" style={{ 
                                    transform: showNormalizedGraph ? 'rotate(45deg)' : 'rotate(0deg)',
                                    transition: 'transform 0.2s ease',
                                    flexShrink: 0
                                }} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
<path d="M9.96094 19.9219C15.459 19.9219 19.9219 15.459 19.9219 9.96094C19.9219 4.46289 15.459 0 9.96094 0C4.46289 0 0 4.46289 0 9.96094C0 15.459 4.46289 19.9219 9.96094 19.9219ZM9.96094 18.2617C5.37109 18.2617 1.66016 14.5508 1.66016 9.96094C1.66016 5.37109 5.37109 1.66016 9.96094 1.66016C14.5508 1.66016 18.2617 5.37109 18.2617 9.96094C18.2617 14.5508 14.5508 18.2617 9.96094 18.2617Z"/>
<path d="M10.7715 13.6426V6.25977C10.7715 5.76172 10.4297 5.41992 9.94141 5.41992C9.46289 5.41992 9.13086 5.76172 9.13086 6.25977V13.6426C9.13086 14.1309 9.46289 14.4727 9.94141 14.4727C10.4297 14.4727 10.7715 14.1406 10.7715 13.6426ZM6.25977 10.7617H13.6523C14.1406 10.7617 14.4824 10.4395 14.4824 9.96094C14.4824 9.47266 14.1406 9.13086 13.6523 9.13086H6.25977C5.76172 9.13086 5.42969 9.47266 5.42969 9.96094C5.42969 10.4395 5.76172 10.7617 6.25977 10.7617Z"/>
</svg>

                            Show normalized expression
                        </button>
                                                    </div>
                    <div className="headline-button-wrapper">
                        <div className="button-wrapper-mobile">
                                                </div>
                    </div>
                    <div className="ix-wrapper">
                        <div className="button-wrapper-desktop">
                        </div>
                    </div>
                </div>
                <div className="result-content-wrapper"                         
                                                        style={{
                            height: showNormalizedGraph ? 'auto' : '0',
                            overflow: 'hidden',
                            transition: 'max-height 0.3s ease-in-out'
                        }}>
                    <div className="result-content">
                        <div className="graph-wrapper">
                            <svg ref={normalizedSvgRef} width={"100%"} height={"100%"}></svg>
                        </div>
                    </div>
                </div>
            </div>
            <div className="parameter-over-wrapper">
                {selectedGenes.length > 0 ? (
                        selectedGenes.map((selectedGene) => {
                            const uniqueKey = getGeneKey(selectedGene.gene, selectedGene.study, selectedGene.tissue, selectedGene.condition);
                            const colorIndex = getGeneColor(uniqueKey);
                            const color = geneColors[colorIndex];
                            const params = sineParams[uniqueKey];
                            return (
                                <div 
                                    key={`${selectedGene.gene}-${selectedGene.study}-${selectedGene.tissue}-${selectedGene.condition}`} 
                                    className="parameter-card-item has-shadow"
                                >
                                    <div style={{ 
                                        display: 'flex', 
                                        justifyContent: 'space-between', 
                                        alignItems: 'start',
                                    }}>
                                        <h2>Results for {selectedGene.gene} ({getStudyDisplayName(selectedGene.study)})</h2>
                                        <button className="delete-button"
                                            onClick={() => {
                                                setSelectedGenes(prev => prev.filter(sg => 
                                                    sg.gene !== selectedGene.gene || 
                                                    sg.study !== selectedGene.study || 
                                                    sg.tissue !== selectedGene.tissue || 
                                                    sg.condition !== selectedGene.condition
                                                ));
                                            }}
                                            aria-label={`Remove ${selectedGene.gene}`}
                                        >
                                            <svg className="fill-svg" viewBox="0 0 15 17" xmlns="http://www.w3.org/2000/svg">
<path d="M5.20662 14.542C5.50104 14.542 5.69474 14.3588 5.687 14.0916L5.44681 5.92367C5.43906 5.6565 5.24537 5.48093 4.96644 5.48093C4.67201 5.48093 4.47832 5.66413 4.48607 5.93131L4.71851 14.0916C4.72625 14.3664 4.91995 14.542 5.20662 14.542ZM7.50002 14.542C7.79444 14.542 8.00364 14.3588 8.00364 14.0916V5.93131C8.00364 5.66413 7.79444 5.48093 7.50002 5.48093C7.2056 5.48093 7.00415 5.66413 7.00415 5.93131V14.0916C7.00415 14.3588 7.2056 14.542 7.50002 14.542ZM9.80115 14.542C10.0801 14.542 10.2738 14.3664 10.2815 14.0916L10.514 5.93131C10.5217 5.66413 10.328 5.48093 10.0336 5.48093C9.75466 5.48093 9.56099 5.6565 9.55322 5.93131L9.32075 14.0916C9.31306 14.3588 9.50672 14.542 9.80115 14.542ZM4.09867 3.48856H5.33059V1.85497C5.33059 1.41985 5.64051 1.13741 6.10539 1.13741H8.87915C9.344 1.13741 9.65398 1.41985 9.65398 1.85497V3.48856H10.8859V1.77863C10.8859 0.671757 10.1575 0 8.96436 0H6.02016C4.82697 0 4.09867 0.671757 4.09867 1.77863V3.48856ZM0.581097 4.09925H14.4267C14.7444 4.09925 15 3.83207 15 3.51909C15 3.20611 14.7444 2.94657 14.4267 2.94657H0.581097C0.271178 2.94657 0 3.20611 0 3.51909C0 3.8397 0.271178 4.09925 0.581097 4.09925ZM3.95146 17H11.0563C12.1643 17 12.9081 16.2901 12.9623 15.1985L13.5047 3.9542H12.2572L11.7381 15.0687C11.7227 15.5268 11.3895 15.8473 10.9324 15.8473H4.05993C3.6183 15.8473 3.28513 15.5191 3.26189 15.0687L2.71178 3.9542H1.49536L2.04546 15.2061C2.09969 16.2977 2.828 17 3.95146 17Z"/>
</svg>
                                            </button>
                                                    </div>
                                    <div className="parameter-wrapper">
                                        <div className="parameter-element" style={{ color: color }}>
                                            <span className="parameter-tag">rAmplitude</span> 
                                            {params?.amplitude !== undefined 
                                                ? params.amplitude.toFixed(4) 
                                                : "-"}
                                                </div>
                                        <div className="vertical-divider switch"></div>
                                        <div className="parameter-element" style={{ color: color }}>
                                            <span className="parameter-tag">MESOR</span> 
                                            {params?.base !== undefined 
                                                ? params.base.toFixed(4) 
                                                : "-"}
                                        </div>
                                        <div className="vertical-divider switch"></div>
                                        <div className="parameter-element" style={{ color: color }}>
                                            <span className="parameter-tag">Peak Phase</span> 
                                            {params?.phase !== undefined 
                                                ? params.phase.toFixed(4) 
                                                : "-"}
                                </div>
                                        <div className="vertical-divider switch"></div>
                                        <div className="parameter-element" style={{ color: color }}>
                                            <span className="parameter-tag">p-Value</span> 
                                            {params?.pvalue !== undefined 
                                                ? (params.pvalue.toFixed(4) === "0.0000" 
                                                    ? "<0.0001" 
                                                    : params.pvalue.toFixed(4)) 
                                                : "-"
                                            }
                            </div>
                        </div>
                                </div>
                            );
                        })
                        ) : (
                        <div className="parameter-card-item has-shadow">
                            <div className="parameter-element">
                                <span>No genes selected</span>
                  </div>
                  </div>
                    )}
        </div>
        </div>
        {activePopUp && (
        <div className="pop-up-wrapper">
                <div className="background-blur active" onClick={closePopUp}></div>
                    <div className="pop-up-window active" onClick={(e) => e.stopPropagation()}>
                    <div className="pop-up active" onClick={(e) => e.stopPropagation()}>
                        <button className="info-button" onClick={closePopUp} style={{ position: 'absolute', top: 'var(--size-24px)', right: 'var(--size-24px)' }}>
                        <svg className="fill-svg" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                            <path d="M9.96094 19.9219C15.459 19.9219 19.9219 15.459 19.9219 9.96094C19.9219 4.46289 15.459 0 9.96094 0C4.46289 0 0 4.46289 0 9.96094C0 15.459 4.46289 19.9219 9.96094 19.9219ZM9.96094 18.2617C5.37109 18.2617 1.66016 14.5508 1.66016 9.96094C1.66016 5.37109 5.37109 1.66016 9.96094 1.66016C14.5508 1.66016 18.2617 5.37109 18.2617 9.96094C18.2617 14.5508 14.5508 18.2617 9.96094 18.2617Z"/>
                            <path d="M7.1875 13.8477L13.8379 7.1875C13.9941 7.04102 14.0723 6.85547 14.0723 6.64062C14.0723 6.21094 13.7207 5.86914 13.291 5.86914C13.0762 5.86914 12.9004 5.94727 12.7539 6.10352L6.07422 12.7441C5.92773 12.9004 5.83984 13.0762 5.83984 13.3008C5.83984 13.7402 6.19141 14.0918 6.62109 14.0918C6.85547 14.0918 7.04102 13.9941 7.1875 13.8477ZM12.7344 13.8477C12.8809 13.9941 13.0664 14.0918 13.291 14.0918C13.7207 14.0918 14.0723 13.7402 14.0723 13.3008C14.0723 13.0762 13.9941 12.9004 13.8379 12.7441L7.16797 6.10352C7.02148 5.94727 6.83594 5.86914 6.62109 5.86914C6.19141 5.86914 5.83984 6.21094 5.83984 6.64062C5.83984 6.85547 5.92773 7.04102 6.07422 7.1875L12.7344 13.8477Z"/>
                        </svg>
                    </button>
                        {activePopUp.type === 'all-studies' ? (
                            <div className="pop-up-content">
                                <div className="headline-wrapper">
                                    <h2>General information</h2>
                                    <p>Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet.</p>
                                </div>
                                {allStudiesForPopUp.length > 0 ? (
                                    <div className="headline-wrapper">
                                            <h2>List of all available studies</h2>
                                            {/* Search bar for studies */}
                                            <div style={{ marginBottom: 'var(--size-24px)' }}>
                                                <div className="input-wrapper">
                                                    <svg className="fill-svg search-icon" viewBox="0 0 15 15" xmlns="http://www.w3.org/2000/svg">
                                                        <path d="M13.848 12.752L9.978 8.882C10.679 7.953 11.1 6.801 11.1 5.55C11.1 2.49 8.611 0 5.55 0C2.49 0 0 2.49 0 5.55C0 8.611 2.49 11.1 5.55 11.1C6.801 11.1 7.953 10.679 8.882 9.978L12.752 13.848C12.903 13.999 13.102 14.076 13.3 14.076C13.498 14.076 13.696 14 13.848 13.848C14.151 13.545 14.151 13.055 13.848 12.752ZM1.1 5.55C1.1 3.096 3.097 1.1 5.55 1.1C8.004 1.1 10 3.097 10 5.55C10 8.003 8.004 10 5.55 10C3.096 10 1.1 8.004 1.1 5.55Z"/>
                                                    </svg>
                                                    <input
                                                        type="text"
                                                        placeholder="Search studies"
                                                        value={studyPopUpSearchTerm}
                                                        onChange={(e) => setStudyPopUpSearchTerm(e.target.value)}
                                                    />
                                                </div>
                                            </div>
                                            <div className="study-list">
                                                {(() => {
                                                    const filteredStudies = allStudiesForPopUp.filter(study => {
                                                        if (!studyPopUpSearchTerm.trim()) return true;
                                                        const searchLower = studyPopUpSearchTerm.toLowerCase().trim();
                                                        const titleMatch = study.displayName?.toLowerCase().includes(searchLower) || false;
                                                        const descriptionMatch = study.description?.toLowerCase().includes(searchLower) || false;
                                                        return titleMatch || descriptionMatch;
                                                    });
                                                    
                                                    if (filteredStudies.length === 0) {
                                                        return (
                                                            <div style={{ padding: 'var(--size-24px)', textAlign: 'center', color: 'var(--fade-40)' }}>
                                                                {studyPopUpSearchTerm.trim() 
                                                                    ? `No studies found matching "${studyPopUpSearchTerm}"`
                                                                    : 'No studies available.'
                                                                }
                                                            </div>
                                                        );
                                                    }
                                                    
                                                    return filteredStudies.map((study, index) => (
                                                        <div key={index} className="study-item">
                                                            <div className="radio-item">
                                                                <p>{study.displayName}</p>
                                                            </div>
                                                            {study.description && (
                                                                <p className="description-text">
                                                                    {study.description}
                                                                </p>
                                                            )}
                                                            <div className="text-button-wrapper">
                                                                {study.link && (
                                                                    <a className="text-button"
                                                                        href={study.link.startsWith('http://') || study.link.startsWith('https://') ? study.link : `https://${study.link}`}
                                                                        target="_blank" 
                                                                        rel="noopener noreferrer"
                                                                    >
                                                                        View Study
                                                                        <svg className="fill-svg download-icon" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                                                            <path d="M9.96094 19.9219C15.459 19.9219 19.9219 15.459 19.9219 9.96094C19.9219 4.46289 15.459 0 9.96094 0C4.46289 0 0 4.46289 0 9.96094C0 15.459 4.46289 19.9219 9.96094 19.9219ZM9.96094 18.2617C5.37109 18.2617 1.66016 14.5508 1.66016 9.96094C1.66016 5.37109 5.37109 1.66016 9.96094 1.66016C14.5508 1.66016 18.2617 5.37109 18.2617 9.96094C18.2617 14.5508 14.5508 18.2617 9.96094 18.2617Z"/>
                                                                            <path d="M5.79102 10.7227H11.4453L13.2227 10.6543C13.6035 10.6348 13.9258 10.3418 13.9258 9.95117C13.9258 9.56055 13.6035 9.26758 13.2227 9.24805L11.4453 9.17969L5.79102 9.16992C5.38086 9.16992 5.0293 9.53125 5.0293 9.95117C5.0293 10.3711 5.38086 10.7227 5.79102 10.7227ZM11.0059 13.9648C11.2109 13.9648 11.3672 13.8867 11.5137 13.7402L14.6191 10.5176C14.8145 10.3223 14.8828 10.1465 14.8828 9.95117C14.8828 9.74609 14.8145 9.58008 14.6191 9.38477L11.5137 6.16211C11.3672 6.01562 11.2109 5.9375 11.0059 5.9375C10.6055 5.9375 10.3223 6.24023 10.3223 6.65039C10.3223 6.83594 10.3906 7.04102 10.5566 7.17773L12.1387 8.66211L13.5059 9.95117L12.1387 11.2402L10.5566 12.7246C10.3906 12.8613 10.3223 13.0762 10.3223 13.2617C10.3223 13.6719 10.6055 13.9648 11.0059 13.9648Z"/>
                                                                        </svg>
                                                                    </a>
                                                                )}
                                                                {study.publicationLink && (
                                                                    <a className="text-button"
                                                                        href={study.publicationLink.startsWith('http://') || study.publicationLink.startsWith('https://') ? study.publicationLink : `https://${study.publicationLink}`}
                                                                        target="_blank" 
                                                                        rel="noopener noreferrer"
                                                                    >
                                                                        View Publication
                                                                        <svg className="fill-svg download-icon" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                                                            <path d="M9.96094 19.9219C15.459 19.9219 19.9219 15.459 19.9219 9.96094C19.9219 4.46289 15.459 0 9.96094 0C4.46289 0 0 4.46289 0 9.96094C0 15.459 4.46289 19.9219 9.96094 19.9219ZM9.96094 18.2617C5.37109 18.2617 1.66016 14.5508 1.66016 9.96094C1.66016 5.37109 5.37109 1.66016 9.96094 1.66016C14.5508 1.66016 18.2617 5.37109 18.2617 9.96094C18.2617 14.5508 14.5508 18.2617 9.96094 18.2617Z"/>
                                                                            <path d="M5.79102 10.7227H11.4453L13.2227 10.6543C13.6035 10.6348 13.9258 10.3418 13.9258 9.95117C13.9258 9.56055 13.6035 9.26758 13.2227 9.24805L11.4453 9.17969L5.79102 9.16992C5.38086 9.16992 5.0293 9.53125 5.0293 9.95117C5.0293 10.3711 5.38086 10.7227 5.79102 10.7227ZM11.0059 13.9648C11.2109 13.9648 11.3672 13.8867 11.5137 13.7402L14.6191 10.5176C14.8145 10.3223 14.8828 10.1465 14.8828 9.95117C14.8828 9.74609 14.8145 9.58008 14.6191 9.38477L11.5137 6.16211C11.3672 6.01562 11.2109 5.9375 11.0059 5.9375C10.6055 5.9375 10.3223 6.24023 10.3223 6.65039C10.3223 6.83594 10.3906 7.04102 10.5566 7.17773L12.1387 8.66211L13.5059 9.95117L12.1387 11.2402L10.5566 12.7246C10.3906 12.8613 10.3223 13.0762 10.3223 13.2617C10.3223 13.6719 10.6055 13.9648 11.0059 13.9648Z"/>
                                                                        </svg>
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ));
                                                })()}
                                            </div>
                                    </div>
                                ) : (
                                    <div className="headline-wrapper">
                                        <p>No studies available.</p>
                                    </div>
                                )}
                            </div>
                        ) : typeof activePopUp.content === 'string' ? (
                    <div className="headline-wrapper">
                                {activePopUp.title && <h2>{activePopUp.title}</h2>}
                                <p>{activePopUp.content}</p>
                    </div>
                        ) : (
                            activePopUp.content
                        )}
                    </div>
                    </div>
                    </div>
        )}
        <div className="footer-wrapper-mobile">
            <Footer/>
        </div>
      </main>
    </div>
  );
}