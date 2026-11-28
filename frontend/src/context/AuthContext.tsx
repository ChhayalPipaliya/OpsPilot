import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { authService } from "../services/authService";
import apiClient, { setAccessToken } from "../services/api";
import { User, Organization, ApiResponse } from "../types";

export interface AuthContextType {
    user: User | null;
    organization: Organization | null;
    isAuthenticated: boolean;
    isPlatformAdmin: boolean;
    loading: boolean;
    login: (credentials: { email: string; password: string; rememberMe?: boolean }) => Promise<ApiResponse<any>>;
    demoLogin: (demoKey: string) => Promise<ApiResponse<any>>;
    platformDemoLogin: () => Promise<ApiResponse<any>>;
    register: (data: any) => Promise<ApiResponse<any>>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
    const [user, setUser] = useState<User | null>(() => {
        try {
            const stored = localStorage.getItem("opspilot_user");
            return stored ? JSON.parse(stored) : null;
        } catch {
            return null;
        }
    });
    const [organization, setOrganization] = useState<Organization | null>(() => {
        try {
            const stored = localStorage.getItem("opspilot_org");
            return stored ? JSON.parse(stored) : null;
        } catch {
            return null;
        }
    });
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        const initializeAuth = async () => {
            try {
                const storedUser = localStorage.getItem("opspilot_user");
                const storedOrg = localStorage.getItem("opspilot_org");
                const storedToken = localStorage.getItem("opspilot_access_token");

                let currentUser: User | null = null;
                let currentOrg: Organization | null = null;

                if (storedUser) {
                    try {
                        currentUser = JSON.parse(storedUser);
                        setUser(currentUser);
                    } catch {
                        localStorage.removeItem("opspilot_user");
                    }
                }
                if (storedOrg) {
                    try {
                        currentOrg = JSON.parse(storedOrg);
                        setOrganization(currentOrg);
                    } catch {
                        localStorage.removeItem("opspilot_org");
                    }
                }
                if (storedToken) {
                    setAccessToken(storedToken);
                }

                let sessionValid = false;
                if (storedToken) {
                    try {
                        const meRes = await authService.me();
                        if (meRes?.data?.user) {
                            setUser(meRes.data.user);
                            localStorage.setItem(
                                "opspilot_user",
                                JSON.stringify(meRes.data.user),
                            );
                            if (meRes.data.organization) {
                                setOrganization(meRes.data.organization);
                                localStorage.setItem(
                                    "opspilot_org",
                                    JSON.stringify(meRes.data.organization),
                                );
                            }
                            sessionValid = true;
                        }
                    } catch {
                        sessionValid = false;
                    }
                }
                if (!sessionValid && (storedToken || storedUser)) {
                    try {
                        const refreshRes = await apiClient.post("/auth/refresh");
                        const token = refreshRes?.data?.accessToken;
                        if (token) {
                            setAccessToken(token);
                            const meRes = await authService.me();
                            if (meRes?.data?.user) {
                                setUser(meRes.data.user);
                                localStorage.setItem(
                                    "opspilot_user",
                                    JSON.stringify(meRes.data.user),
                                );
                                if (meRes.data.organization) {
                                    setOrganization(meRes.data.organization);
                                    localStorage.setItem(
                                        "opspilot_org",
                                        JSON.stringify(meRes.data.organization),
                                    );
                                }
                                sessionValid = true;
                            }
                        }
                    } catch (refreshErr: any) {
                        if (refreshErr?.status === 401 || !currentUser) {
                            setUser(null);
                            setOrganization(null);
                            setAccessToken(null);
                            localStorage.removeItem("opspilot_user");
                            localStorage.removeItem("opspilot_org");
                            localStorage.removeItem("opspilot_access_token");
                        }
                    }
                }
            } catch (e) {
                console.error("Failed to parse cached auth state:", e);
            } finally {
                setLoading(false);
            }
        };
        initializeAuth();
    }, []);

    const login = async (credentials: { email: string; password: string; rememberMe?: boolean }) => {
        const response = await authService.login(credentials);
        if (response?.data?.user) {
            setUser(response.data.user);
        }
        if (response?.data?.organization) {
            setOrganization(response.data.organization);
        } else {
            setOrganization(null);
        }
        return response;
    };

    const demoLogin = async (demoKey: string) => {
        const response = await authService.demoLogin(demoKey);
        if (response?.data?.user) {
            setUser(response.data.user);
        }
        if (response?.data?.organization) {
            setOrganization(response.data.organization);
        } else {
            setOrganization(null);
        }
        return response;
    };

    const platformDemoLogin = async () => {
        const response = await authService.platformDemoLogin();
        if (response?.data?.user) {
            setUser(response.data.user);
        }
        setOrganization(null);
        return response;
    };

    const register = async (data: any) => {
        const response = await authService.register(data);
        if (response?.data?.user) {
            setUser(response.data.user);
        }
        if (response?.data?.organization) {
            setOrganization(response.data.organization);
        }
        return response;
    };

    const logout = async () => {
        try {
            await authService.logout();
        } finally {
            setUser(null);
            setOrganization(null);
            setAccessToken(null);
            localStorage.removeItem("opspilot_user");
            localStorage.removeItem("opspilot_org");
            localStorage.removeItem("opspilot_access_token");
        }
    };

    const isPlatformAdmin = user?.role === "PLATFORM_ADMIN";
    return (
        <AuthContext.Provider
            value={{
                user,
                organization,
                isAuthenticated: !!user,
                isPlatformAdmin,
                loading,
                login,
                demoLogin,
                platformDemoLogin,
                register,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};

export default AuthContext;
