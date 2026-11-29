import React, { createContext, useContext, useState, useEffect } from 'react';
import { Project } from '../types';
import { projectsApi } from '../api';
import { useTasks } from './TaskContext';
import { useAuth } from './AuthContext';
import { useTaskBoardSocket } from '../hooks/useTaskBoardSocket';

interface ProjectContextType {
  projects: Project[];
  createProject: (name: string) => Promise<Project>;
  renameProject: (id: string, name: string) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  activeProject?: Project;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [projects, setProjects] = useState<Project[]>([]);
  const { activeProjectId, setActiveProjectId, refreshTasks } = useTasks();
  const { token } = useAuth();

  const loadProjects = async () => {
    const list = await projectsApi.getProjects();
    setProjects(list);
    if (list.length > 0 && !list.some((p) => p.id === activeProjectId)) {
      setActiveProjectId(list[0].id);
    } else if (list.length === 0) {
      setActiveProjectId('');
    }
  };

  useEffect(() => {
    loadProjects();
  }, [token]);

  useTaskBoardSocket(token, {
    onTasksUpdated: () => {
      refreshTasks();
    },
    onProjectsUpdated: () => {
      loadProjects();
    },
  });

  const createProject = async (name: string) => {
    const created = await projectsApi.createProject(name);
    await loadProjects();
    setActiveProjectId(created.id);
    return created;
  };

  const renameProject = async (id: string, name: string) => {
    await projectsApi.renameProject(id, name);
    await loadProjects();
  };

  const deleteProject = async (id: string) => {
    await projectsApi.deleteProject(id);
    const list = await projectsApi.getProjects();
    setProjects(list);
    if (activeProjectId === id) {
      setActiveProjectId(list.length > 0 ? list[0].id : '');
    }
  };

  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0];

  return (
    <ProjectContext.Provider value={{ projects, createProject, renameProject, deleteProject, activeProject }}>
      {children}
    </ProjectContext.Provider>
  );
};

export const useProjects = () => {
  const context = useContext(ProjectContext);
  if (!context) throw new Error('useProjects must be used within a ProjectProvider');
  return context;
};
